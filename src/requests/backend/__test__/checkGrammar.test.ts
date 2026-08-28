import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

import {
	DEFAULT_LLM_API_KEY,
	DEFAULT_LLM_API_URL,
	DEFAULT_LLM_MODEL,
} from '../../../lib/translators/llm/LLMTranslator';
import {
	checkGrammar,
	checkGrammarFactory,
	GRAMMAR_CHECK_SYSTEM_PROMPT,
} from '../checkGrammar';

describe('checkGrammar backend request', () => {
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

	const setupFactory = (llmConfigOverrides = {}) => {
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

		cleanup = checkGrammarFactory({
			config: mockConfig,
			backgroundContext: {} as any,
		});

		return { mockConfig };
	};

	it('returns empty string when text is empty or only whitespace', async () => {
		const mockFetch = vi.fn();
		globalThis.fetch = mockFetch;

		setupFactory();

		const result = await checkGrammar('   ');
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

		setupFactory();

		const result = await checkGrammar('hello world.');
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

		setupFactory();

		await expect(checkGrammar('test')).rejects.toThrow(
			'LLM API error: 401 Unauthorized',
		);
	});

	it('throws error when API key is missing/empty', async () => {
		setupFactory({ apiKey: '' });

		await expect(checkGrammar('test')).rejects.toThrow('LLM API key is not set');
	});
});
