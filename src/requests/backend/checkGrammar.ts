import { deriveChatCompletionsUrl } from '../../lib/translators/llm/llmModels';
import {
	DEFAULT_LLM_API_KEY,
	DEFAULT_LLM_API_URL,
	DEFAULT_LLM_MODEL,
} from '../../lib/translators/llm/LLMTranslator';
import { type } from '../../lib/types';

import { buildBackendRequest } from '../utils/requestBuilder';

export const GRAMMAR_CHECK_SYSTEM_PROMPT = `You are an expert multilingual proofreader and editor. Analyze the user's input text for grammatical errors, spelling mistakes, punctuation issues, and awkward phrasing.

Structure your response with the following markdown format:
**Corrected text:**
[Write the fully corrected, natural version here]

**Corrections:**
- [List each specific correction with a brief explanation. If there are no errors, write: "No errors found. The text is grammatically correct."]

Do not include introductory greetings or concluding conversational remarks.`;

export const [checkGrammarFactory, checkGrammarRequest] = buildBackendRequest<
	{
		text: string;
	},
	string
>('checkGrammar', {
	requestValidator: type.type({
		text: type.string,
	}),
	responseValidator: type.string,

	factoryHandler:
		({ config }) =>
		async ({ text }) => {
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
});

export const checkGrammar = (text: string) => checkGrammarRequest({ text });
