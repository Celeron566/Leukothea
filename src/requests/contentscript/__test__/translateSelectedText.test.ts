import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import browser from 'webextension-polyfill';

import {
	translateSelectedText,
	translateSelectedTextFactory,
} from '../translateSelectedText';

describe('translateSelectedText tab request', () => {
	let cleanup: (() => void) | null = null;
	const mockTranslateSelectedText = vi.fn();
	let messageListener: ((message: any, sender: any) => any) | null = null;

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
		await messageListener!(
			{ action: 'translateSelectedText', data: undefined },
			{} as any,
		);
		expect(mockTranslateSelectedText).toHaveBeenCalledWith(undefined);
	});

	it('handles message event with text payload and passes text', async () => {
		expect(messageListener).not.toBeNull();
		await messageListener!(
			{ action: 'translateSelectedText', data: { text: 'selected text sample' } },
			{} as any,
		);
		expect(mockTranslateSelectedText).toHaveBeenCalledWith('selected text sample');
	});

	it('rejects invalid payload types', async () => {
		expect(messageListener).not.toBeNull();
		await expect(
			messageListener!(
				{ action: 'translateSelectedText', data: { text: 12345 } },
				{} as any,
			),
		).rejects.toThrow();
	});
});
