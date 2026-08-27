import { recordDictionaryTombstones } from '../../../app/Background/WebDAVSyncManager/dictionaryTombstones';
import { buildBackendRequest } from '../../utils/requestBuilder';

import { flush, getEntries } from './data';
import { notifyDictionaryClear } from '.';

export const [clearTranslationsFactory, clearTranslations] = buildBackendRequest(
	'clearTranslations',
	{
		factoryHandler:
			({ backgroundContext }) =>
			async () => {
				const allEntries = await getEntries();
				if (allEntries.length > 0) {
					const now = Date.now();
					await recordDictionaryTombstones(
						allEntries.map(({ data }) => ({
							translation: data.translation,
							timestamp: data.timestamp,
							deletedAt: now,
							translator: data.translator,
						})),
					).catch((error) => {
						console.error(
							'[dictionary] failed to record tombstones before clear',
							error,
						);
					});
				}

				await flush();
				notifyDictionaryClear();
				void backgroundContext
					.getWebDAVSyncManager()
					.onLocalDictionaryWrite()
					.catch((error) => {
						console.error(
							'[dictionary] failed to schedule WebDAV sync after clear',
							error,
						);
					});
			},
	},
);
