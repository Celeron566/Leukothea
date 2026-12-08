import { useCallback, useRef, useState } from 'react';

export type ToastMessage = {
	text: string;
	type: 'error' | 'info';
};

export type PublicToastMessage = ToastMessage & {
	id: symbol;
};

interface Options {
	hideDelay?: number;
}

export const useToastMessages = ({ hideDelay = 3000 }: Options) => {
	const [messagePointers, setMessagePointers] = useState<symbol[]>([]);
	const [messagesMap] = useState(
		() =>
			new Map<
				symbol,
				ToastMessage & {
					timer: null | number;
				}
			>(),
	);

	const updateMessageState = useCallback(() => {
		setMessagePointers(Array.from(messagesMap.keys()));
	}, [messagesMap]);

	const deleteMessage = useCallback(
		(ptr: symbol) => {
			const message = messagesMap.get(ptr);
			if (message === undefined) return;

			if (message.timer !== null) {
				window.clearTimeout(message.timer);
				message.timer = null;
			}

			if (messagesMap.delete(ptr)) {
				updateMessageState();
			}
		},
		[messagesMap, updateMessageState],
	);

	const globalErrorMessageHalt = useRef(false);
	const toggleMessageHalt = useCallback(
		(isHalted: boolean, msgPtr?: symbol) => {
			if (msgPtr === undefined) {
				if (isHalted === globalErrorMessageHalt.current) return;

				globalErrorMessageHalt.current = isHalted;
				for (const messagePtr of messagesMap.keys()) {
					toggleMessageHalt(isHalted, messagePtr);
				}
				return;
			}

			const message = messagesMap.get(msgPtr);
			if (message === undefined) return;

			if (isHalted) {
				if (message.timer !== null) {
					window.clearTimeout(message.timer);
					message.timer = null;
				}
			} else if (message.timer === null) {
				message.timer = window.setTimeout(() => {
					deleteMessage(msgPtr);
				}, hideDelay);
			}
		},
		[deleteMessage, hideDelay, messagesMap],
	);

	const addMessage = useCallback(
		(
			messageOrText: ToastMessage | string,
			messageType: ToastMessage['type'] = 'info',
		) => {
			const normalized: ToastMessage =
				typeof messageOrText === 'string'
					? { text: messageOrText, type: messageType }
					: messageOrText;
			const msgPtr = Symbol();
			const timer = window.setTimeout(() => {
				deleteMessage(msgPtr);
			}, hideDelay);

			messagesMap.set(msgPtr, { ...normalized, timer });
			updateMessageState();
		},
		[deleteMessage, hideDelay, messagesMap, updateMessageState],
	);

	const messages: PublicToastMessage[] = [];
	for (const id of messagePointers) {
		const message = messagesMap.get(id);
		if (message !== undefined) {
			messages.push({ id, text: message.text, type: message.type });
		}
	}

	return {
		messages,
		addMessage,
		deleteMessage,
		haltMessages: toggleMessageHalt,
	} as const;
};
