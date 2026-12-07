import type { ISchedulerTranslateOptions } from 'anylang/scheduling';
import { z } from 'zod';

import { TranslationEntryWithKeySchema } from '../app/Background/Dictionary/data';
import { TranslationHistoryEntryWithKeySchema } from '../app/Background/History/data';
import { WebDAVSyncStatusSchema } from '../app/Background/WebDAVSyncManager/syncStatusSchema';
import { AppConfig, ArrayOfStrings } from '../types/runtime';
import { TranslationSchema } from '../types/translation/Translation';

const WebDAVCredentialsOverrideSchema = z
	.object({
		url: z.string().optional(),
		username: z.string().optional(),
		password: z.string().optional(),
	})
	.optional();

export const BackgroundProtocol = {
	ping: {
		request: z.void(),
		response: z.literal('pong'),
	},
	translate: {
		request: z.object({
			text: z.string(),
			from: z.string(),
			to: z.string(),
			options: z
				.custom<ISchedulerTranslateOptions>(
					(value) =>
						value === undefined ||
						(typeof value === 'object' && value !== null),
				)
				.optional(),
			pageTitle: z.string().optional(),
		}),
		response: z.string(),
	},
	checkGrammar: {
		request: z.object({
			text: z.string(),
		}),
		response: z.string(),
	},
	summarizePage: {
		request: z.object({
			text: z.string(),
			title: z.string().optional(),
			url: z.string().optional(),
			truncated: z.boolean().optional(),
		}),
		response: z.string(),
	},
	suggestLanguage: {
		request: z.string(),
		response: z.string().nullable(),
	},
	getTranslatorFeatures: {
		request: z.void(),
		response: z.object({
			supportedLanguages: ArrayOfStrings,
			isSupportAutodetect: z.boolean(),
		}),
	},
	getUserLanguagePreferences: {
		request: z.void(),
		response: z.string(),
	},
	getAvailableTranslators: {
		request: z.void(),
		response: z.record(z.string(), z.string()),
	},
	clearCache: {
		request: z.void(),
		response: z.void(),
	},
	listLLMModels: {
		request: z.object({
			apiUrl: z.string(),
			apiKey: z.string().optional(),
		}),
		response: z.object({
			models: z.array(z.string()),
			error: z.string().optional(),
		}),
	},

	// TTS
	'tts.getSpeakers': {
		request: z.void(),
		response: z.record(z.string(), z.string()),
	},
	'tts.getTTS': {
		request: z.object({
			text: z.string(),
			lang: z.string(),
		}),
		response: z.array(z.string()),
	},
	'tts.getTTSLanguages': {
		request: z.void(),
		response: z.array(z.string()),
	},

	// History
	addTranslationHistoryEntry: {
		request: z.object({
			translation: TranslationSchema,
			origin: z.string(),
		}),
		response: z.number().nullable(),
	},
	getTranslationHistoryEntries: {
		request: z
			.object({
				search: z.string().optional(),
				from: z.number().optional(),
				limitFrom: z.number().optional(),
				limit: z.number().optional(),
				options: z.object({ order: z.enum(['desc', 'asc']) }).optional(),
				ignoreCase: z.boolean().optional(),
			})
			.optional(),
		response: z.array(TranslationHistoryEntryWithKeySchema),
	},
	deleteTranslationHistoryEntry: {
		request: z.number(),
		response: z.void(),
	},
	clearTranslationHistory: {
		request: z.void(),
		response: z.void(),
	},

	// Config
	getConfig: {
		request: z.void(),
		response: AppConfig,
	},
	setConfig: {
		request: AppConfig,
		response: z.void(),
	},
	resetConfig: {
		request: z.void(),
		response: z.void(),
	},
	updateConfig: {
		request: z.record(z.string(), z.unknown()),
		response: z.object({
			success: z.boolean(),
			errors: z.record(z.string(), z.string()).nullable(),
		}),
	},

	// WebDAV Sync
	testWebDAVConnection: {
		request: WebDAVCredentialsOverrideSchema,
		response: z.object({
			ok: z.boolean(),
			error: z.string().optional(),
			status: z.number().optional(),
		}),
	},
	syncWebDAVNow: {
		request: WebDAVCredentialsOverrideSchema,
		response: WebDAVSyncStatusSchema,
	},
	forcePushWebDAVRemote: {
		request: WebDAVCredentialsOverrideSchema,
		response: WebDAVSyncStatusSchema,
	},
	getWebDAVSyncStatus: {
		request: z.void(),
		response: WebDAVSyncStatusSchema,
	},

	// Dictionary
	addTranslation: {
		request: TranslationSchema,
		response: z.number(),
	},
	deleteTranslation: {
		request: z.number(),
		response: z.void(),
	},
	findTranslation: {
		request: TranslationSchema.partial(),
		response: z.number().nullable(),
	},
	getTranslations: {
		request: z.void(),
		response: z.array(TranslationEntryWithKeySchema),
	},
	clearTranslations: {
		request: z.void(),
		response: z.void(),
	},

	// Recent languages
	getRecentUsedLanguages: {
		request: z.void(),
		response: z.array(z.string()),
	},
	addRecentUsedLanguage: {
		request: z.string(),
		response: z.void(),
	},
} as const;

export const TabProtocol = {
	ping: {
		request: z.void(),
		response: z.literal('pong'),
	},
	translateSelectedText: {
		request: z
			.object({
				text: z.string().optional(),
			})
			.optional(),
		response: z.void(),
	},
	summarizePage: {
		request: z.void(),
		response: z.void(),
	},
} as const;

export type BackgroundAction = keyof typeof BackgroundProtocol & string;
export type TabAction = keyof typeof TabProtocol & string;
