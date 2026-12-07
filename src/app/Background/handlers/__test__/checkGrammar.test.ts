import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	DEFAULT_LLM_API_KEY,
	DEFAULT_LLM_API_URL,
	DEFAULT_LLM_MODEL,
} from '../../../../lib/translators/llm/LLMTranslator';
import { callBackground } from '../../../../messaging/client';
import { BackgroundProtocol } from '../../../../messaging/protocol';
import { createBackgroundRpcRouter } from '../../../../messaging/rpc';
import { GRAMMAR_CHECK_SYSTEM_PROMPT, translationHandlers } from '../translationHandlers';

describe('checkGrammar backend handler', () => {
	const originalFetch = globalThis.fetch;
	let cleanup: (() => void) | null = null;

	beforeEach(() => {
		vi.restoreAllMocks();
	});

	afterEach(() => {
		if (cleanup) {
			cleanup();
			cleanup = null;
		}
		globalThis.fetch = originalFetch;
	});

	const setupHandler = (llmConfigOverrides = {}) => {
		const configData = {
			llmTranslator: {
				apiKey: DEFAULT_LLM_API_KEY,
				apiUrl: DEFAULT_LLM_API_URL,
				model: DEFAULT_LLM_MODEL,
				...llmConfigOverrides,
			},
		};
		const mockConfig = {
			get: vi.fn().mockResolvedValue(configData),
		} as any;

		cleanup = createBackgroundRpcRouter(
			async () => ({
				config: mockConfig,
				backgroundContext: {} as any,
			}),
			{ checkGrammar: BackgroundProtocol.checkGrammar } as any,
			{ checkGrammar: translationHandlers.checkGrammar } as any,
		);

		return { mockConfig };
	};

	it('returns empty string when text is empty or only whitespace', async () => {
		const mockFetch = vi.fn();
		globalThis.fetch = mockFetch;

		setupHandler();

		const result = await callBackground('checkGrammar', { text: '   ' });
		expect(result).toBe('');
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it('calls LLM API with correct prompt, model and returns formatted output', async () => {
		const mockResponse = {
			choices: [
				{
					message: {
						content:
							'**Corrected text:**\nHello world.\n\n**Corrections:**\n- Capitalized first word.',
					},
				},
			],
		};

		const mockFetch = vi.fn().mockResolvedValue({
			ok: true,
			json: vi.fn().mockResolvedValue(mockResponse),
		});
		globalThis.fetch = mockFetch;

		setupHandler();

		const result = await callBackground('checkGrammar', { text: 'hello world.' });
		expect(result).toBe(
			'**Corrected text:**\nHello world.\n\n**Corrections:**\n- Capitalized first word.',
		);

		expect(mockFetch).toHaveBeenCalledTimes(1);
		const [url, requestInit] = mockFetch.mock.calls[0];
		expect(url).toBe('https://opencode.ai/zen/v1/chat/completions');
		expect(requestInit.method).toBe('POST');
		expect(requestInit.headers).toEqual({
			'Content-Type': 'application/json',
			Authorization: `Bearer ${DEFAULT_LLM_API_KEY}`,
		});

		const body = JSON.parse(requestInit.body);
		expect(body.model).toBe(DEFAULT_LLM_MODEL);
		expect(body.temperature).toBe(0.2);
		expect(body.messages).toEqual([
			{
				role: 'system',
				content: GRAMMAR_CHECK_SYSTEM_PROMPT,
			},
			{
				role: 'user',
				content: 'hello world.',
			},
		]);
	});

	it('throws error when API returns non-ok status', async () => {
		const mockFetch = vi.fn().mockResolvedValue({
			ok: false,
			status: 401,
			statusText: 'Unauthorized',
		});
		globalThis.fetch = mockFetch;

		setupHandler();

		await expect(callBackground('checkGrammar', { text: 'test' })).rejects.toThrow(
			'LLM API error: 401 Unauthorized',
		);
	});

	it('throws error when API key is missing/empty', async () => {
		setupHandler({ apiKey: '' });

		await expect(callBackground('checkGrammar', { text: 'test' })).rejects.toThrow(
			'LLM API key is not set',
		);
	});
});
