import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { browser } from 'wxt/browser';

import {
	translateSelectedText,
	translateSelectedTextFactory,
} from '../translateSelectedText';

describe('translateSelectedText tab request', () => {
	let cleanup: (() => void) | null = null;
	const mockTranslateSelectedText = vi.fn();
	let messageListener:
		| ((
				message: any,
				sender: any,
				sendResponse: (response?: any) => void,
		  ) => boolean | undefined)
		| null = null;

	const dispatchToListener = (message: unknown) =>
		new Promise<{ keepOpen: boolean | undefined; response: unknown }>((resolve) => {
			let keepOpen: boolean | undefined;
			keepOpen = messageListener!(message, {} as any, (response: unknown) => {
				resolve({ keepOpen, response });
			});
		});

	beforeEach(() => {
		vi.clearAllMocks();
		messageListener = null;

		vi.spyOn(browser.runtime.onMessage, 'addListener').mockImplementation(
			(listener: any) => {
				messageListener = listener;
			},
		);

		const mockPageTranslationContext = {
			getTextTranslator: () => ({
				translateSelectedText: mockTranslateSelectedText,
			}),
		} as any;

		cleanup = translateSelectedTextFactory({
			$config: {} as any,
			pageTranslationContext: mockPageTranslationContext,
		});
	});

	afterEach(() => {
		if (cleanup) {
			cleanup();
			cleanup = null;
		}
	});

	it('sends tab message with correct action and payload via translateSelectedText', async () => {
		const sendSpy = vi
			.spyOn(browser.tabs, 'sendMessage')
			.mockResolvedValue(undefined as any);

		await translateSelectedText(1);
		expect(sendSpy).toHaveBeenCalledWith(1, {
			action: 'translateSelectedText',
			data: undefined,
		});

		await translateSelectedText(2, { text: 'custom selection' });
		expect(sendSpy).toHaveBeenCalledWith(2, {
			action: 'translateSelectedText',
			data: { text: 'custom selection' },
		});
	});

	it('handles message event without payload and passes undefined', async () => {
		expect(messageListener).not.toBeNull();
		const { keepOpen, response } = await dispatchToListener({
			action: 'translateSelectedText',
			data: undefined,
		});
		expect(keepOpen).toBe(true);
		expect(response).toEqual({ __leukotheaRpc: 'ok', data: undefined });
		expect(mockTranslateSelectedText).toHaveBeenCalledWith(undefined);
	});

	it('handles message event with text payload and passes text', async () => {
		expect(messageListener).not.toBeNull();
		const { keepOpen, response } = await dispatchToListener({
			action: 'translateSelectedText',
			data: { text: 'selected text sample' },
		});
		expect(keepOpen).toBe(true);
		expect(response).toEqual({ __leukotheaRpc: 'ok', data: undefined });
		expect(mockTranslateSelectedText).toHaveBeenCalledWith('selected text sample');
	});

	it('rejects invalid payload types', async () => {
		expect(messageListener).not.toBeNull();
		const { keepOpen, response } = await dispatchToListener({
			action: 'translateSelectedText',
			data: { text: 12345 },
		});
		expect(keepOpen).toBe(true);
		expect(response).toMatchObject({
			__leukotheaRpc: 'err',
			error: {
				name: 'TypeError',
				message: expect.stringContaining('Invalid type'),
			},
		});
	});
});
