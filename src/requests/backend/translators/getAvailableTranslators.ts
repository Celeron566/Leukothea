import { embeddedTranslators } from '../../../app/Background';
import { type } from '../../../lib/types';
import { buildBackendRequest } from '../../utils/requestBuilder';

/**
 * Return all available built-in translators
 */
export const [getAvailableTranslatorsFactory, getAvailableTranslators] =
	buildBackendRequest('getAvailableTranslators', {
		responseValidator: type.record(type.string, type.string),
		factoryHandler: () => async () => {
			const translatorsMap: Record<string, string> = {};

			for (const [key, translatorClass] of Object.entries(embeddedTranslators)) {
				translatorsMap[key] = translatorClass.translatorName;
			}

			return translatorsMap;
		},
	});
