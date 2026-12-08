import { FC } from 'react';
import { X } from 'lucide-react';

import { cn } from '../../lib/cn';

import { PublicToastMessage } from './useToastMessages';

export interface ToastMessagesProps {
	messages: PublicToastMessage[];
	haltMessages: (state: boolean) => void;
	deleteMessage: (id: symbol) => void;
}

export const ToastMessages: FC<ToastMessagesProps> = ({
	messages,
	haltMessages,
	deleteMessage,
}) => {
	if (messages.length === 0) return null;

	return (
		<div
			onMouseOver={() => {
				haltMessages(true);
			}}
			onMouseLeave={() => {
				haltMessages(false);
			}}
			className="fixed right-[16px] bottom-[16px] z-[2147483645] flex max-w-[360px] flex-col gap-[8px]"
		>
			{messages.map(({ text, type, id }, index) => (
				<button
					key={index}
					type="button"
					onClick={() => {
						deleteMessage(id);
					}}
					className={cn(
						'flex cursor-pointer items-start justify-between gap-[10px] rounded-[8px] border px-[12px] py-[10px] text-left text-[13px] leading-[18px] shadow-[var(--popup-shadow)] transition-opacity hover:opacity-90',
						type === 'error'
							? 'border-[var(--danger)]/40 bg-[var(--danger)] text-white'
							: 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)]',
					)}
				>
					<span className="min-w-0 flex-1 break-words">{text}</span>
					<X className="mt-[2px] h-[14px] w-[14px] shrink-0 opacity-75" />
				</button>
			))}
		</div>
	);
};
