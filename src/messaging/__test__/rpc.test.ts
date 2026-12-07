import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';

import { tabHandlers } from '../../app/ContentScript/requestHandlers';
import { createPromiseWithControls } from '../../lib/utils/createPromiseWithControls';
import { callBackground, translateSelectedText } from '../client';
import { BackgroundProtocol, TabProtocol } from '../protocol';
import { createBackgroundRpcRouter, createTabRpcRouter } from '../rpc';

describe('MV3 typed RPC & tab routing', () => {
	const cleanups: Array<() => void> = [];

	afterEach(() => {
		while (cleanups.length > 0) {
			cleanups.pop()?.();
		}
		vi.restoreAllMocks();
	});

	it('round-trips async success over fakeBrowser.runtime.sendMessage (return true + sendResponse)', async () => {
		const sendSpy = vi.spyOn(browser.runtime, 'sendMessage');

		cleanups.push(
			createBackgroundRpcRouter(
				async () => ({ config: {} as any, backgroundContext: {} as any }),
				{ suggestLanguage: BackgroundProtocol.suggestLanguage } as any,
				{
					suggestLanguage: async (text: string) => {
						await Promise.resolve();
						return text.includes('hola') ? 'es' : 'en';
					},
				} as any,
				{ registerLocalDispatcher: false },
			),
		);

		const lang = await callBackground('suggestLanguage', 'hola mundo');
		expect(lang).toBe('es');
		expect(sendSpy).toHaveBeenCalledWith({
			action: 'suggestLanguage',
			data: 'hola mundo',
		});
	});

	it('rejects invalid request & response payloads with diagnostic TypeError over remote channel', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

		cleanups.push(
			createBackgroundRpcRouter(
				async () => ({ config: {} as any, backgroundContext: {} as any }),
				{
					addTranslationHistoryEntry:
						BackgroundProtocol.addTranslationHistoryEntry,
					getRecentUsedLanguages: BackgroundProtocol.getRecentUsedLanguages,
				} as any,
				{
					addTranslationHistoryEntry: async () => 1,
					// Deliberately violate response schema (number instead of string[])
					getRecentUsedLanguages: async () => 123 as any,
				} as any,
				{ registerLocalDispatcher: false },
			),
		);

		const reqErr = await callBackground('addTranslationHistoryEntry', {
			origin: 999 as any,
			translation: {} as any,
		}).catch((err: unknown) => err);

		expect(reqErr).toBeInstanceOf(TypeError);
		expect((reqErr as TypeError).message).toContain(
			'backend:addTranslationHistoryEntry:request: Invalid type',
		);

		const resErr = await callBackground('getRecentUsedLanguages').catch(
			(err: unknown) => err,
		);
		expect(resErr).toBeInstanceOf(TypeError);
		expect((resErr as TypeError).message).toContain(
			'backend:getRecentUsedLanguages:response: Invalid type',
		);

		errorSpy.mockRestore();
	});

	it('queues early messages sent before lazy getReadyApp context resolves', async () => {
		const deferredContext = createPromiseWithControls<{
			config: any;
			backgroundContext: any;
		}>();

		cleanups.push(
			createBackgroundRpcRouter(
				() => deferredContext.promise,
				{ ping: BackgroundProtocol.ping } as any,
				{ ping: async () => 'pong' as const } as any,
				{ registerLocalDispatcher: false },
			),
		);

		let resolved = false;
		const pingPromise = callBackground('ping').then((res) => {
			resolved = true;
			return res;
		});

		await Promise.resolve();
		expect(resolved).toBe(false);

		deferredContext.resolve({ config: {} as any, backgroundContext: {} as any });

		await expect(pingPromise).resolves.toBe('pong');
	});

	it('dispatches directly via localDispatcher in same background context without runtime.sendMessage', async () => {
		const sendSpy = vi.spyOn(browser.runtime, 'sendMessage');

		cleanups.push(
			createBackgroundRpcRouter(
				async () => ({ config: {} as any, backgroundContext: {} as any }),
				{ ping: BackgroundProtocol.ping } as any,
				{ ping: async () => 'pong' as const } as any,
				{ registerLocalDispatcher: true },
			),
		);

		const res = await callBackground('ping');
		expect(res).toBe('pong');
		expect(sendSpy).not.toHaveBeenCalled();
	});

	it('handles tab RPC router actions, optional payloads, and invalid request rejection', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const mockTranslateSelectedText = vi.fn();
		let messageListener:
			| ((
					message: unknown,
					sender: any,
					sendResponse: (response?: unknown) => void,
			  ) => boolean | undefined)
			| null = null;

		vi.spyOn(browser.runtime.onMessage, 'addListener').mockImplementation(
			(listener: any) => {
				messageListener = listener;
			},
		);

		const mockPageTranslationContext = {
			getTextTranslator: () => ({
				translateSelectedText: mockTranslateSelectedText,
			}),
			getPageSummarizer: () => null,
		} as any;

		cleanups.push(
			createTabRpcRouter(
				{ pageTranslationContext: mockPageTranslationContext },
				TabProtocol,
				tabHandlers,
			),
		);

		const sendSpy = vi
			.spyOn(browser.tabs, 'sendMessage')
			.mockResolvedValue({ __leukotheaRpc: 'ok', data: undefined } as any);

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

		const dispatchToTabListener = (message: unknown) =>
			new Promise<{ keepOpen: boolean | undefined; response: unknown }>(
				(resolve) => {
					const keepOpen = messageListener!(
						message,
						{},
						(response: unknown) => {
							resolve({ keepOpen, response });
						},
					);
				},
			);

		const emptyResult = await dispatchToTabListener({
			action: 'translateSelectedText',
			data: undefined,
		});
		expect(emptyResult.keepOpen).toBe(true);
		expect(emptyResult.response).toEqual({ __leukotheaRpc: 'ok', data: undefined });
		expect(mockTranslateSelectedText).toHaveBeenCalledWith(undefined);

		const textResult = await dispatchToTabListener({
			action: 'translateSelectedText',
			data: { text: 'selected text sample' },
		});
		expect(textResult.keepOpen).toBe(true);
		expect(textResult.response).toEqual({ __leukotheaRpc: 'ok', data: undefined });
		expect(mockTranslateSelectedText).toHaveBeenCalledWith('selected text sample');

		const badResult = await dispatchToTabListener({
			action: 'translateSelectedText',
			data: { text: 12345 },
		});
		expect(badResult.keepOpen).toBe(true);
		expect(badResult.response).toMatchObject({
			__leukotheaRpc: 'err',
			error: {
				name: 'TypeError',
				message: expect.stringContaining(
					'tab:translateSelectedText:request: Invalid type',
				),
			},
		});

		errorSpy.mockRestore();
	});
});
