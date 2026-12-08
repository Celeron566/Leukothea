import { getDefaultConfig } from '../../../config';
import { getMessage } from '../../../lib/language';
import { checkTypeByPath } from '../../../lib/types';
import { setByPath } from '../../../lib/utils/object';
import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';
import { AppConfig } from '../../../types/runtime';

import { TranslatorsCacheStorage } from '../TranslatorsCacheStorage';
import { HandlerContext } from './types';

type ConfigHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	| 'ping'
	| 'getConfig'
	| 'setConfig'
	| 'resetConfig'
	| 'updateConfig'
	| 'clearCache'
	| 'getUserLanguagePreferences'
>;

export const configHandlers: ConfigHandlers = {
	ping: async () => 'pong' as const,

	getConfig: async (_data, { config }) => config.get(),

	setConfig: async (newConfig, { config }) => {
		await config.set(newConfig);
	},

	resetConfig: async (_data, { config }) => {
		// Re-resolve browser language at reset time (not module load).
		await config.set(getDefaultConfig());
	},

	updateConfig: async (configMap, { config, backgroundContext }) => {
		const actualConfig = await config.get();
		const newConfigSegments = structuredClone(actualConfig);

		const errors: Record<string, string> = {};
		for (const path in configMap) {
			const pathArray = path.split('.');
			if (pathArray.length === 0) {
				throw new TypeError(`Invalid path "${path}"`);
			}

			const value = configMap[path];
			if (checkTypeByPath(AppConfig, pathArray, value)) {
				setByPath(newConfigSegments as Record<string, unknown>, path, value);
			} else {
				errors[path] = getMessage('settings_message_common_invalidValueType');
			}
		}

		const translateManager = await backgroundContext.getTranslateManager();
		if ('translatorModule' in newConfigSegments) {
			const translators = translateManager.getTranslators();
			const translatorId = newConfigSegments.translatorModule;
			if (!(translatorId in translators)) {
				throw new Error(`Translator "${translatorId}" is unavailable`);
			}
		}

		if (Object.keys(errors).length > 0) {
			return {
				success: false,
				errors,
			};
		}

		console.warn('Update config', actualConfig, newConfigSegments);
		await config.set(newConfigSegments);
		return {
			success: true,
			errors: null,
		};
	},

	clearCache: async (_data, { backgroundContext }) => {
		const translateManager = await backgroundContext.getTranslateManager();
		const translators = translateManager.getTranslators();
		for (const translatorName in translators) {
			const cache = new TranslatorsCacheStorage(translatorName);
			await cache.clear();
		}
	},

	getUserLanguagePreferences: async (_data, { config }) => {
		const { language } = await config.get();
		return language;
	},
};
