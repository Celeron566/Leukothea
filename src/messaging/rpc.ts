import { Browser, browser } from 'wxt/browser';
import { z } from 'zod';

import { tryDecode } from '../lib/types';

export type RpcSpec<Req = unknown, Res = unknown> = {
	request: z.ZodType<Req, z.ZodTypeDef, unknown>;
	response: z.ZodType<Res, z.ZodTypeDef, unknown>;
};

export type ProtocolMap = Record<string, RpcSpec<any, any>>;

export type RequestOf<Spec> = Spec extends RpcSpec<infer Req, any> ? Req : never;
export type ResponseOf<Spec> = Spec extends RpcSpec<any, infer Res> ? Res : never;

export type RpcHandlers<P extends ProtocolMap, Context> = {
	[K in keyof P]: (
		data: RequestOf<P[K]>,
		context: Context,
		sender: Browser.runtime.MessageSender,
	) => Promise<ResponseOf<P[K]>> | ResponseOf<P[K]>;
};

export type RpcWireResponse =
	| { __leukotheaRpc: 'ok'; data: unknown }
	| {
			__leukotheaRpc: 'err';
			error: { name: string; message: string; stack?: string };
	  };

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
	value instanceof Promise ||
	(value !== null &&
		(typeof value === 'object' || typeof value === 'function') &&
		typeof (value as { then?: unknown }).then === 'function');

export const serializeRpcError = (error: unknown): RpcWireResponse => {
	if (error instanceof Error) {
		return {
			__leukotheaRpc: 'err',
			error: {
				name: error.name || 'Error',
				message: error.message,
				stack: error.stack,
			},
		};
	}

	return {
		__leukotheaRpc: 'err',
		error: {
			name: 'Error',
			message: typeof error === 'string' ? error : String(error),
		},
	};
};

const isRpcWireResponse = (value: unknown): value is RpcWireResponse => {
	if (value == null || typeof value !== 'object') return false;
	const kind = (value as { __leukotheaRpc?: unknown }).__leukotheaRpc;
	return kind === 'ok' || kind === 'err';
};

export const unwrapRpcResponse = (response: unknown): any => {
	if (!isRpcWireResponse(response)) {
		return response;
	}

	if (response.__leukotheaRpc === 'ok') {
		return response.data;
	}

	const { name, message, stack } = response.error;
	const err = name === 'TypeError' ? new TypeError(message) : new Error(message);
	err.name = name || 'Error';
	if (stack) {
		err.stack = stack;
	}
	throw err;
};

export type LocalBackgroundDispatcher = (
	action: string,
	data: unknown,
	sender: Browser.runtime.MessageSender,
) => Promise<unknown>;

let localBackgroundDispatcher: LocalBackgroundDispatcher | null = null;

export const getLocalBackgroundDispatcher = (): LocalBackgroundDispatcher | null =>
	localBackgroundDispatcher;

export const createBackgroundRpcRouter = <P extends ProtocolMap, Context>(
	getContext: () => Promise<Context>,
	protocol: P,
	handlers: RpcHandlers<P, Context>,
	options?: { registerLocalDispatcher?: boolean },
): (() => void) => {
	const registerLocalDispatcher = options?.registerLocalDispatcher ?? true;

	const dispatch: LocalBackgroundDispatcher = async (action, rawData, sender) => {
		const spec = protocol[action];
		const handler = handlers[action];
		if (!spec || !handler) {
			throw new Error(`Unknown background RPC action "${action}"`);
		}

		const validData = tryDecode(spec.request, rawData, {
			context: `backend:${action}:request`,
		});

		const context = await getContext();
		return handler(validData, context, sender);
	};

	if (registerLocalDispatcher) {
		localBackgroundDispatcher = dispatch;
	}

	const wrapper = (
		message: unknown,
		sender: Browser.runtime.MessageSender,
		sendResponse: (response?: unknown) => void,
	): boolean | undefined => {
		if (message == null || typeof message !== 'object') {
			return undefined;
		}

		const { action, data } = message as { action?: unknown; data?: unknown };
		if (typeof action !== 'string' || !(action in protocol)) {
			return undefined;
		}

		void dispatch(action, data, sender).then(
			(result) => {
				sendResponse({ __leukotheaRpc: 'ok', data: result });
			},
			(error) => {
				sendResponse(serializeRpcError(error));
			},
		);
		return true;
	};

	browser.runtime.onMessage.addListener(wrapper);

	return () => {
		browser.runtime.onMessage.removeListener(wrapper);
		if (registerLocalDispatcher && localBackgroundDispatcher === dispatch) {
			localBackgroundDispatcher = null;
		}
	};
};

export const createTabRpcRouter = <P extends ProtocolMap, Context>(
	context: Context,
	protocol: P,
	handlers: RpcHandlers<P, Context>,
): (() => void) => {
	const wrapper = (
		message: unknown,
		sender: Browser.runtime.MessageSender,
		sendResponse: (response?: unknown) => void,
	): boolean | undefined => {
		if (message == null || typeof message !== 'object') {
			return undefined;
		}

		const { action, data } = message as { action?: unknown; data?: unknown };
		if (typeof action !== 'string' || !(action in protocol)) {
			return undefined;
		}

		const spec = protocol[action];
		const handler = handlers[action];

		void Promise.resolve()
			.then(async () => {
				const validData = tryDecode(spec.request, data, {
					context: `tab:${action}:request`,
				});
				return handler(validData, context, sender);
			})
			.then(
				(result) => {
					sendResponse({ __leukotheaRpc: 'ok', data: result });
				},
				(error) => {
					sendResponse(serializeRpcError(error));
				},
			);
		return true;
	};

	browser.runtime.onMessage.addListener(wrapper);

	return () => {
		browser.runtime.onMessage.removeListener(wrapper);
	};
};

type EventHandler = (
	data: any,
	sender: Browser.runtime.MessageSender,
) => void | unknown | Promise<any>;

export const addMessageListener = (action: string, handler: EventHandler) => {
	const wrapper = (
		message: unknown,
		sender: Browser.runtime.MessageSender,
		sendResponse: (response?: unknown) => void,
	): boolean | undefined => {
		if (
			message == null ||
			typeof message !== 'object' ||
			(message as { action?: unknown }).action !== action
		) {
			return undefined;
		}

		let result: unknown;
		try {
			result = handler((message as { data?: unknown }).data, sender);
		} catch (error) {
			sendResponse(serializeRpcError(error));
			return undefined;
		}

		if (isPromiseLike(result)) {
			void Promise.resolve(result).then(
				(data) => {
					sendResponse({ __leukotheaRpc: 'ok', data });
				},
				(error) => {
					sendResponse(serializeRpcError(error));
				},
			);
			return true;
		}

		if (result !== undefined) {
			sendResponse({ __leukotheaRpc: 'ok', data: result });
		}

		return undefined;
	};

	browser.runtime.onMessage.addListener(wrapper);
	return () => {
		browser.runtime.onMessage.removeListener(wrapper);
	};
};
