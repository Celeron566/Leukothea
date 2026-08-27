import { recordDictionaryTombstone } from '../../../app/Background/WebDAVSyncManager/dictionaryTombstones';
import { type } from '../../../lib/types';
import { buildBackendRequest } from '../../utils/requestBuilder';

import { deleteEntry, getEntry } from './data';
import { notifyDictionaryEntryDelete } from '.';

export const [deleteTranslationFactory, deleteTranslationReq] = buildBackendRequest(
	'deleteTranslation',
	{
		requestValidator: type.number,
		factoryHandler:
			({ backgroundContext }) =>
			async (id) => {
				const entry = await getEntry(id);
				if (entry) {
					await recordDictionaryTombstone({
						translation: entry.translation,
						timestamp: entry.timestamp,
						deletedAt: Date.now(),
						translator: entry.translator,
					}).catch((error) => {
						console.error(
							'[dictionary] failed to record tombstone before delete',
							error,
						);
					});
				}

				await deleteEntry(id);

				notifyDictionaryEntryDelete(id);
				void backgroundContext
					.getWebDAVSyncManager()
					.onLocalDictionaryWrite()
					.catch((error) => {
						console.error(
							'[dictionary] failed to schedule WebDAV sync after delete',
							error,
						);
					});
			},
	},
);

export const deleteTranslation = (id: number) => deleteTranslationReq(id);
