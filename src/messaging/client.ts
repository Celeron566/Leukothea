import type { ISchedulerTranslateOptions } from 'anylang/scheduling';
import { browser } from 'wxt/browser';

import type { TranslationHistoryFetcherOptions } from '../app/Background/History/data';
import { base64ToBlob } from '../lib/blob';
import { getCurrentTabId } from '../lib/browser/tabs';
import { tryDecode } from '../lib/types';
import { AppConfigType } from '../types/runtime';
import { ITranslation } from '../types/translation/Translation';
import { BackgroundAction, BackgroundProtocol, TabAction, TabProtocol } from './protocol';
import {
	getLocalBackgroundDispatcher,
	RequestOf,
	ResponseOf,
	unwrapRpcResponse,
} from './rpc';

type BackgroundRequest<K extends BackgroundAction> = RequestOf<
	(typeof BackgroundProtocol)[K]
>;
type BackgroundResponse<K extends BackgroundAction> = ResponseOf<
	(typeof BackgroundProtocol)[K]
>;
type TabRequest<K extends TabAction> = RequestOf<(typeof TabProtocol)[K]>;
type TabResponse<K extends TabAction> = ResponseOf<(typeof TabProtocol)[K]>;

export const callBackground = async <K extends BackgroundAction>(
	action: K,
	...[data]: undefined extends BackgroundRequest<K>
		? [data?: BackgroundRequest<K>]
		: [data: BackgroundRequest<K>]
): Promise<BackgroundResponse<K>> => {
	const spec = BackgroundProtocol[action];

	const localDispatcher = getLocalBackgroundDispatcher();
	if (localDispatcher !== null) {
		return localDispatcher(action, data, {}) as Promise<BackgroundResponse<K>>;
	}

	const rawResponse = await browser.runtime.sendMessage({ action, data });
	const response = unwrapRpcResponse(rawResponse);
	return tryDecode(spec.response as any, response, {
		context: `backend:${action}:response`,
	}) as BackgroundResponse<K>;
};

export const callTab = async <K extends TabAction>(
	tabId: number,
	action: K,
	...[data]: undefined extends TabRequest<K>
		? [data?: TabRequest<K>]
		: [data: TabRequest<K>]
): Promise<TabResponse<K>> => {
	const spec = TabProtocol[action];

	const rawResponse = await browser.tabs.sendMessage(tabId, { action, data });
	const response = unwrapRpcResponse(rawResponse);
	return tryDecode(spec.response as any, response, {
		context: `tab:${action}:response`,
	}) as TabResponse<K>;
};

const pollPing = async (
	callback: () => Promise<'pong'>,
	timeout?: number,
	delay?: number,
): Promise<boolean> => {
	const startTime = Date.now();
	const sleep = (ms: number) =>
		new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms));

	while (true) {
		try {
			const response = await callback();
			if (response === 'pong') {
				return true;
			}
		} catch {
			// Retry until timeout
		}

		if (timeout !== undefined && Date.now() - startTime >= timeout) {
			return false;
		}

		await sleep(delay ?? 50);
	}
};

//
// Background typed client helpers
//

export const pingBackend = (options?: { timeout?: number; delay?: number }) =>
	pollPing(() => callBackground('ping'), options?.timeout, options?.delay);

export const translate = (
	text: string,
	from: string,
	to: string,
	optionsOrTitle?: ISchedulerTranslateOptions | string,
	pageTitle?: string,
) => {
	let options: ISchedulerTranslateOptions | undefined;
	let resolvedTitle: string | undefined;

	if (typeof optionsOrTitle === 'string') {
		resolvedTitle = optionsOrTitle;
	} else {
		options = optionsOrTitle;
		resolvedTitle = pageTitle;
	}

	return callBackground('translate', {
		text,
		from,
		to,
		options,
		pageTitle: resolvedTitle,
	});
};

export const checkGrammar = (text: string) => callBackground('checkGrammar', { text });

export type SummarizePagePayload = {
	text: string;
	title?: string;
	url?: string;
	truncated?: boolean;
};

export const summarizePage = (payload: SummarizePagePayload) =>
	callBackground('summarizePage', payload);

export const suggestLanguage = (text: string) => callBackground('suggestLanguage', text);

export const getTranslatorFeatures = () => callBackground('getTranslatorFeatures');

export const getUserLanguagePreferences = () =>
	callBackground('getUserLanguagePreferences');

export const getAvailableTranslators = () => callBackground('getAvailableTranslators');

export const clearCache = () => callBackground('clearCache');

export const listLLMModels = (params: { apiUrl: string; apiKey?: string }) =>
	callBackground('listLLMModels', params);

// TTS
export const getSpeakers = () => callBackground('tts.getSpeakers');
export const getTTSLanguages = () => callBackground('tts.getTTSLanguages');

export const getTTS = async (options: { text: string; lang: string }) => {
	const encodedBlobs = await callBackground('tts.getTTS', options);
	const ttsBlobs = encodedBlobs.map((encodedBlob) => {
		const prefix = 'data:audio/mpeg;base64,';
		const slice = encodedBlob.slice(prefix.length);
		return base64ToBlob(slice, 'audio/mpeg');
	});

	return ttsBlobs.map((blob) => window.URL.createObjectURL(blob));
};

// History
export const addTranslationHistoryEntry = (data: {
	translation: ITranslation;
	origin: string;
}) => callBackground('addTranslationHistoryEntry', data);

export const getTranslationHistoryEntries = (
	options?: TranslationHistoryFetcherOptions,
) => callBackground('getTranslationHistoryEntries', options);

export const deleteTranslationHistoryEntry = (id: number) =>
	callBackground('deleteTranslationHistoryEntry', id);

export const clearTranslationHistory = () => callBackground('clearTranslationHistory');

// Config
export const getConfig = () => callBackground('getConfig');
export const setConfig = (config: AppConfigType) => callBackground('setConfig', config);
export const resetConfig = () => callBackground('resetConfig');
export const updateConfig = (patch: Record<string, unknown>) =>
	callBackground('updateConfig', patch);

// WebDAV Sync
export type WebDAVCredentialsOverride = {
	url?: string;
	username?: string;
	password?: string;
};

export const testWebDAVConnection = (credentials?: WebDAVCredentialsOverride) =>
	callBackground('testWebDAVConnection', credentials);

export const syncWebDAVNow = (credentials?: WebDAVCredentialsOverride) =>
	callBackground('syncWebDAVNow', credentials);

export const forcePushWebDAVRemote = (credentials?: WebDAVCredentialsOverride) =>
	callBackground('forcePushWebDAVRemote', credentials);

export const getWebDAVSyncStatus = () => callBackground('getWebDAVSyncStatus');

// Dictionary
export const addTranslation = (translation: ITranslation) =>
	callBackground('addTranslation', translation);

export const deleteTranslation = (id: number) => callBackground('deleteTranslation', id);

export const findTranslation = (translation: Partial<ITranslation>) =>
	callBackground('findTranslation', translation);

export const getTranslations = () => callBackground('getTranslations');

export const clearTranslations = () => callBackground('clearTranslations');

// Recent languages
export const getRecentUsedLanguages = () => callBackground('getRecentUsedLanguages');
export const addRecentUsedLanguage = (language: string) =>
	callBackground('addRecentUsedLanguage', language);

//
// Tab typed client helpers
//

export const pingTab = async (options?: {
	timeout?: number;
	tabId?: number;
	delay?: number;
}) => {
	const actualTabId = options?.tabId ?? (await getCurrentTabId());
	return pollPing(() => callTab(actualTabId, 'ping'), options?.timeout, options?.delay);
};

export const translateSelectedText = (tabId: number, data?: { text?: string }) =>
	callTab(tabId, 'translateSelectedText', data);

export const summarizePageInTab = (tabId: number) => callTab(tabId, 'summarizePage');
