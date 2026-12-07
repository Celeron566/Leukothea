import { detectLanguage } from '../../../lib/language';
import {
	deriveChatCompletionsUrl,
	deriveModelsUrl,
	parseOpenAIModelsResponse,
} from '../../../lib/translators/llm/llmModels';
import {
	DEFAULT_LLM_API_KEY,
	DEFAULT_LLM_API_URL,
	DEFAULT_LLM_MODEL,
} from '../../../lib/translators/llm/LLMTranslator';
import {
	buildSummarizePageSystemPrompt,
	DEFAULT_SUMMARIZE_PAGE_PROMPT,
	formatTargetLanguage,
} from '../../../lib/translators/llm/summarizePagePrompt';
import type { SummarizePagePayload } from '../../../messaging/client';
import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { HandlerContext } from './types';
import { embeddedTranslators } from '..';

export {
	buildSummarizePageSystemPrompt,
	DEFAULT_SUMMARIZE_PAGE_PROMPT,
	formatTargetLanguage,
};

export const GRAMMAR_CHECK_SYSTEM_PROMPT = `You are an expert multilingual proofreader and editor. Analyze the user's input text for grammatical errors, spelling mistakes, punctuation issues, and awkward phrasing.

Structure your response with the following markdown format:
**Corrected text:**
[Write the fully corrected, natural version here]

**Corrections:**
- [List each specific correction with a brief explanation. If there are no errors, write: "No errors found. The text is grammatically correct."]

Do not include introductory greetings or concluding conversational remarks.`;

const MAX_META_LENGTH = 500;

export const buildSummarizePageUserMessage = ({
	text,
	title,
	url,
	truncated,
}: SummarizePagePayload): string => {
	const parts: string[] = [];
	const trimmedTitle = title?.trim().slice(0, MAX_META_LENGTH);
	const trimmedUrl = url?.trim().slice(0, MAX_META_LENGTH);

	if (trimmedTitle) {
		parts.push(`Title: ${trimmedTitle}`);
	}
	if (trimmedUrl) {
		parts.push(`URL: ${trimmedUrl}`);
	}
	if (truncated) {
		parts.push('[Note: page content was truncated to fit length limits.]');
	}

	parts.push(`<page_content>\n${text.trim()}\n</page_content>`);
	return parts.join('\n');
};

type TranslationHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	| 'translate'
	| 'checkGrammar'
	| 'summarizePage'
	| 'suggestLanguage'
	| 'getTranslatorFeatures'
	| 'getAvailableTranslators'
	| 'listLLMModels'
>;

export const translationHandlers: TranslationHandlers = {
	translate: async (
		{ text, from, to, options, pageTitle },
		{ backgroundContext, config },
	) => {
		const translateManager = await backgroundContext.getTranslateManager();

		const { supportedLanguages, isSupportAutodetect } =
			translateManager.getTranslatorFeatures();

		if (
			(from === 'auto' && !isSupportAutodetect) ||
			(from !== 'auto' && !supportedLanguages.includes(from))
		) {
			throw new Error('Source language is not supported by selected translator');
		}
		if (!supportedLanguages.includes(to)) {
			throw new Error('Target language is not supported by selected translator');
		}

		const title = (pageTitle ?? '').trim();

		// When page title is provided and the LLM title toggle is on,
		// bypass the scheduler/cache and call LLMTranslator directly so
		// the title is injected as prompt context.
		if (title.length > 0) {
			try {
				const appConfig = await config.get();
				const enabled = appConfig?.llmTranslator?.includePageTitle;
				const isLLM = appConfig?.translatorModule === 'LLMTranslator';

				if (enabled && isLLM) {
					const translator: any = translateManager.getTranslator();
					if (typeof translator.translate === 'function') {
						return await translator.translate(text, from, to, title);
					}
				}
			} catch {
				// On config read failure etc., fall through to scheduler path
			}
		}

		const scheduler = translateManager.getScheduler();
		return scheduler.translate(text, from, to, options);
	},

	checkGrammar: async ({ text }, { config }) => {
		const trimmedText = text.trim();
		if (!trimmedText) {
			return '';
		}

		const appConfig = await config.get();
		const llmConfig = appConfig?.llmTranslator;
		const apiKey = llmConfig?.apiKey ?? DEFAULT_LLM_API_KEY;
		if (!apiKey) {
			throw new Error(
				'LLM API key is not set. Configure it in extension settings.',
			);
		}

		const rawApiUrl = llmConfig?.apiUrl || DEFAULT_LLM_API_URL;
		const apiUrl = deriveChatCompletionsUrl(rawApiUrl);
		const model = llmConfig?.model || DEFAULT_LLM_MODEL;

		const response = await fetch(apiUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${apiKey}`,
			},
			body: JSON.stringify({
				model,
				messages: [
					{
						role: 'system',
						content: GRAMMAR_CHECK_SYSTEM_PROMPT,
					},
					{
						role: 'user',
						content: trimmedText,
					},
				],
				temperature: 0.2,
			}),
		});

		if (!response.ok) {
			throw new Error(
				`LLM API error: ${response.status} ${response.statusText}`.trim(),
			);
		}

		const data = await response.json();
		const content = data?.choices?.[0]?.message?.content;
		if (typeof content !== 'string') {
			throw new Error('LLM returned an unexpected response');
		}

		return content.trim();
	},

	summarizePage: async ({ text, title, url, truncated }, { config }) => {
		const trimmedText = text.trim();
		if (!trimmedText) {
			return '';
		}

		const appConfig = await config.get();
		const llmConfig = appConfig?.llmTranslator;
		const apiKey = llmConfig?.apiKey ?? DEFAULT_LLM_API_KEY;
		if (!apiKey) {
			throw new Error(
				'LLM API key is not set. Configure it in extension settings.',
			);
		}

		const rawApiUrl = llmConfig?.apiUrl || DEFAULT_LLM_API_URL;
		const apiUrl = deriveChatCompletionsUrl(rawApiUrl);
		const model = llmConfig?.model || DEFAULT_LLM_MODEL;
		const targetLanguage = appConfig?.language || 'en';
		const customPrompt = appConfig?.summarizePage?.prompt;

		const response = await fetch(apiUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${apiKey}`,
			},
			body: JSON.stringify({
				model,
				messages: [
					{
						role: 'system',
						content: buildSummarizePageSystemPrompt(
							targetLanguage,
							customPrompt,
						),
					},
					{
						role: 'user',
						content: buildSummarizePageUserMessage({
							text: trimmedText,
							title,
							url,
							truncated,
						}),
					},
				],
				temperature: 0.2,
			}),
		});

		if (!response.ok) {
			throw new Error(
				`LLM API error: ${response.status} ${response.statusText}`.trim(),
			);
		}

		const data = await response.json();
		const content = data?.choices?.[0]?.message?.content;
		if (typeof content !== 'string') {
			throw new Error('LLM returned an unexpected response');
		}

		return content.trim();
	},

	suggestLanguage: async (text) => detectLanguage(text),

	getTranslatorFeatures: async (_data, { backgroundContext }) => {
		const translateManager = await backgroundContext.getTranslateManager();
		return translateManager.getTranslatorFeatures();
	},

	getAvailableTranslators: async () => {
		const translatorsMap: Record<string, string> = {};
		for (const [key, translatorClass] of Object.entries(embeddedTranslators)) {
			translatorsMap[key] = translatorClass.translatorName;
		}
		return translatorsMap;
	},

	listLLMModels: async ({ apiUrl, apiKey }) => {
		const modelsUrl = deriveModelsUrl(apiUrl);
		if (modelsUrl === null) {
			return {
				models: [],
				error: 'Invalid API URL',
			};
		}

		try {
			const headers: Record<string, string> = {};
			if (apiKey) {
				headers.Authorization = `Bearer ${apiKey}`;
			}

			const response = await fetch(modelsUrl, { headers });
			if (!response.ok) {
				const statusText = response.statusText || 'Request failed';
				return {
					models: [],
					error: `${response.status} ${statusText}`.trim(),
				};
			}

			const body: unknown = await response.json();
			const models = parseOpenAIModelsResponse(body);

			return { models };
		} catch (error) {
			const message =
				error instanceof Error ? error.message : 'Failed to load models';
			return {
				models: [],
				error: message,
			};
		}
	},
};
