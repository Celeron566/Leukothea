import { Browser, browser } from 'wxt/browser';

type RequestHandler = (
	data: any,
	sender: Browser.runtime.MessageSender,
) => void | unknown | Promise<any>;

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

/**
 * Add handler for browser requests in current context (background or content script)
 *
 * @returns cleanup function which remove listener
 */
export function addRequestHandler(action: string, handler: RequestHandler) {
	// Wrapper which handles only messages for this endpoint using MV3 sendResponse + return true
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

	// Register listener
	browser.runtime.onMessage.addListener(wrapper);

	// Return cleanup hook
	const cleanup = () => {
		browser.runtime.onMessage.removeListener(wrapper);
	};
	return cleanup;
}

/**
 * Send request to background scripts
 *
 * It may be `background.ts`, popup or settings
 */
export async function sendBackgroundRequest(action: string, data?: any): Promise<any> {
	const response = await browser.runtime.sendMessage({ action, data });
	return unwrapRpcResponse(response);
}

/**
 * Send request to tab
 */
export async function sendTabRequest(
	tabId: number,
	action: string,
	data?: any,
): Promise<any> {
	const response = await browser.tabs.sendMessage(tabId, { action, data });
	return unwrapRpcResponse(response);
}
