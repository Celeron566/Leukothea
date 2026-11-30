import { deriveChatCompletionsUrl } from '../../lib/translators/llm/llmModels';
import {
	DEFAULT_LLM_API_KEY,
	DEFAULT_LLM_API_URL,
	DEFAULT_LLM_MODEL,
} from '../../lib/translators/llm/LLMTranslator';
import {
	buildSummarizePageSystemPrompt,
	DEFAULT_SUMMARIZE_PAGE_PROMPT,
	formatTargetLanguage,
} from '../../lib/translators/llm/summarizePagePrompt';
import { type } from '../../lib/types';

import { buildBackendRequest } from '../utils/requestBuilder';

export {
	buildSummarizePageSystemPrompt,
	DEFAULT_SUMMARIZE_PAGE_PROMPT,
	formatTargetLanguage,
};

export type SummarizePagePayload = {
	text: string;
	title?: string;
	url?: string;
	truncated?: boolean;
};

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

export const [summarizePageFactory, summarizePageRequest] = buildBackendRequest<
	SummarizePagePayload,
	string
>('summarizePage', {
	requestValidator: type.intersection([
		type.type({
			text: type.string,
		}),
		type.partial({
			title: type.string,
			url: type.string,
			truncated: type.boolean,
		}),
	]),
	responseValidator: type.string,

	factoryHandler:
		({ config }) =>
		async ({ text, title, url, truncated }) => {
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
});

export const summarizePage = (payload: SummarizePagePayload) =>
	summarizePageRequest(payload);
