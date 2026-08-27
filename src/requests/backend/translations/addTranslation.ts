import { removeDictionaryTombstone } from '../../../app/Background/WebDAVSyncManager/dictionaryTombstones';
import { type } from '../../../lib/types';
import { TranslationType } from '../../../types/translation/Translation';
import { buildBackendRequest } from '../../utils/requestBuilder';

import { addEntry } from './data';
import { notifyDictionaryEntryAdd } from '.';

export const [addTranslationFactory, addTranslation] = buildBackendRequest(
	'addTranslation',
	{
		requestValidator: TranslationType,
		responseValidator: type.number,

		factoryHandler:
			({ backgroundContext }) =>
			async (translation) => {
				const id = await addEntry({
					translation,
					timestamp: new Date().getTime(),
				});

				await removeDictionaryTombstone(translation).catch((error) => {
					console.error(
						'[dictionary] failed to remove tombstone after add',
						error,
					);
				});

				notifyDictionaryEntryAdd(translation);
				void backgroundContext
					.getWebDAVSyncManager()
					.onLocalDictionaryWrite()
					.catch((error) => {
						console.error(
							'[dictionary] failed to schedule WebDAV sync after add',
							error,
						);
					});

				return id;
			},
	},
);
