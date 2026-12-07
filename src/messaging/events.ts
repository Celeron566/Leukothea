import { browser } from 'wxt/browser';

import { getAllTabs } from '../lib/browser/tabs';
import { AppConfigType } from '../types/runtime';
import { ITranslation } from '../types/translation/Translation';
import { addMessageListener } from './rpc';

export const APP_CONFIG_UPDATE_EVENT = 'global.appConfigUpdate';

const DICTIONARY_EVENTS = {
	ADD: 'event:updateDictionary.add',
	DELETE: 'event:updateDictionary.delete',
	CLEAR: 'event:updateDictionary.clear',
} as const;

const isBenignDisconnectError = (error: unknown): boolean => {
	if (!(error instanceof Error)) return false;
	return (
		error.message.includes(
			'Could not establish connection. Receiving end does not exist.',
		) ||
		error.message.includes('The message port closed before a response was received.')
	);
};

/**
 * Broadcast config updates to extension pages and open tabs.
 */
export const sendAppConfigUpdateEvent = (config: AppConfigType) => {
	browser.runtime
		.sendMessage({ action: APP_CONFIG_UPDATE_EVENT, data: config })
		.catch(() => {});

	void getAllTabs().then((tabs) => {
		tabs.forEach((tab) => {
			browser.tabs
				.sendMessage(tab.id, { action: APP_CONFIG_UPDATE_EVENT, data: config })
				.catch(() => {});
		});
	});
};

export const onAppConfigUpdated = (handler: (config: AppConfigType) => void) =>
	addMessageListener(APP_CONFIG_UPDATE_EVENT, handler);

export const notifyDictionaryEntryAdd = (translation: ITranslation) => {
	browser.runtime
		.sendMessage({ action: DICTIONARY_EVENTS.ADD, data: translation })
		.catch((error) => {
			if (!isBenignDisconnectError(error)) {
				throw error;
			}
		});
};

export const onDictionaryEntryAdd = (onAdd: (translation: ITranslation) => unknown) =>
	addMessageListener(DICTIONARY_EVENTS.ADD, onAdd);

export const notifyDictionaryEntryDelete = (id: number) => {
	browser.runtime
		.sendMessage({ action: DICTIONARY_EVENTS.DELETE, data: id })
		.catch((error) => {
			if (!isBenignDisconnectError(error)) {
				throw error;
			}
		});
};

export const onDictionaryEntryDelete = (id: number, onDelete: () => unknown) =>
	addMessageListener(DICTIONARY_EVENTS.DELETE, (entryId: number) => {
		if (entryId === id) {
			onDelete();
		}
	});

export const notifyDictionaryClear = () => {
	browser.runtime
		.sendMessage({ action: DICTIONARY_EVENTS.CLEAR, data: undefined })
		.catch((error) => {
			if (!isBenignDisconnectError(error)) {
				throw error;
			}
		});
};

export const onClearDictionary = (onClear: () => unknown) =>
	addMessageListener(DICTIONARY_EVENTS.CLEAR, onClear);
