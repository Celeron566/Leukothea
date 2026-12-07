import { isLanguageCodeISO639v1 } from 'anylang/languages';
import { z } from 'zod';

export const ArrayOfStrings = z.array(z.string()).describe('ArrayOfStrings');

export const LangCode = z
	.string()
	.refine((input) => isLanguageCodeISO639v1(input), {
		message: 'Invalid ISO 639-1 language code',
	})
	.describe('LangCode');

export const LangCodeWithAuto = z
	.string()
	.refine((input) => input === 'auto' || isLanguageCodeISO639v1(input), {
		message: 'Invalid language code',
	})
	.describe('LangCodeWithAuto');

export const AppConfig = z
	.object({
		language: z.string(),
		/**
		 * When set, skip language detection and always translate from this language.
		 * `null` keeps the normal detect / auto behavior.
		 */
		fixedSourceLanguage: z.union([z.null(), LangCode]),
		/**
		 * UI color scheme: light, dark, or auto (follow system preference).
		 */
		themeMode: z.enum(['light', 'dark', 'auto']),
		translatorModule: z.string(),
		ttsModule: z.string(),
		/**
		 * Options for the built-in OpenAI-compatible LLM translator
		 */
		llmTranslator: z.object({
			apiKey: z.string(),
			apiUrl: z.string(),
			model: z.string(),
			/**
			 * System prompt template. Use `{from}` and `{to}` for language codes, `{title}` for page title.
			 */
			prompt: z.string(),
			/**
			 * When true, send document.title as extra prompt context to LLM.
			 */
			includePageTitle: z.boolean(),
		}),
		scheduler: z.object({
			useCache: z.boolean(),
			translateRetryAttemptLimit: z.number(),
			isAllowDirectTranslateBadChunks: z.boolean(),
			directTranslateLength: z.union([z.number(), z.null()]),
			translatePoolDelay: z.number(),
			chunkSizeForInstantTranslate: z.union([z.number(), z.null()]),
		}),
		cache: z.object({
			ignoreCase: z.boolean(),
		}),
		selectTranslator: z.object({
			enabled: z.boolean(),
			zIndex: z.union([z.number(), z.undefined()]),
			focusOnTranslateButton: z.union([z.boolean(), z.undefined()]),
			rememberDirection: z.boolean(),
			modifiers: z.array(z.enum(['ctrlKey', 'altKey', 'shiftKey', 'metaKey'])),
			strictSelection: z.boolean(),
			detectedLangFirst: z.boolean(),
			showOnceForSelection: z.boolean(),
			isUseAutoForDetectLang: z.boolean(),
			/**
			 * Hide selection popup when detected language matches "Your language"
			 */
			skipWhenSameAsUserLanguage: z.boolean(),
			timeoutForHideButton: z.number(),
			/**
			 * Opacity of the selection TextTranslator popup card (0–1)
			 */
			opacity: z.number(),
			mode: z.enum(['popupButton', 'quickTranslate', 'contextMenu']),
		}),
		textTranslator: z.object({
			rememberText: z.boolean(),
			spellCheck: z.boolean(),
			suggestLanguage: z.boolean(),
			suggestLanguageAlways: z.boolean(),
		}),
		popup: z.object({
			rememberLastTab: z.boolean(),
		}),
		summarizePage: z.object({
			enabled: z.boolean(),
			/**
			 * System prompt template for page summarization. Supports `{language}` placeholder.
			 */
			prompt: z.string(),
		}),
		history: z.object({
			enabled: z.boolean(),
		}),
		/**
		 * Multi-device sync settings (WebDAV).
		 * Syncs AppConfig (`linguist-config.json`) and dictionary (`linguist-dictionary.json`).
		 * History stays local.
		 */
		sync: z.object({
			webdav: z.object({
				enabled: z.boolean(),
				/** Base collection URL, e.g. https://nextcloud.example/remote.php/dav/files/user/ */
				url: z.string(),
				username: z.string(),
				/** Stored plaintext in storage.local (same as llm apiKey). */
				password: z.string(),
				/**
				 * When false (default), LLM API key is not synced (push preserves
				 * remote key; pull keeps local key). WebDAV username/password are
				 * always local-only regardless of this flag.
				 */
				syncSecrets: z.boolean(),
			}),
		}),
	})
	.describe('AppConfig');

export type AppConfigType = z.infer<typeof AppConfig>;
