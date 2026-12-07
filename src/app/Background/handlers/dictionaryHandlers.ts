import {
	notifyDictionaryClear,
	notifyDictionaryEntryAdd,
	notifyDictionaryEntryDelete,
} from '../../../messaging/events';
import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import {
	addEntry,
	deleteEntry,
	findEntry,
	flush,
	getEntries,
	getEntry,
} from '../Dictionary/data';
import {
	recordDictionaryTombstone,
	recordDictionaryTombstones,
	removeDictionaryTombstone,
} from '../WebDAVSyncManager/dictionaryTombstones';
import { HandlerContext } from './types';

type DictionaryHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	| 'addTranslation'
	| 'deleteTranslation'
	| 'findTranslation'
	| 'getTranslations'
	| 'clearTranslations'
>;

export const dictionaryHandlers: DictionaryHandlers = {
	addTranslation: async (translation, { backgroundContext }) => {
		const id = await addEntry({
			translation,
			timestamp: Date.now(),
		});

		await removeDictionaryTombstone(translation).catch((error) => {
			console.error('[dictionary] failed to remove tombstone after add', error);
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

	deleteTranslation: async (id, { backgroundContext }) => {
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

	findTranslation: async (translation) => {
		const entry = await findEntry({ translation });
		return entry === null ? null : entry.key;
	},

	getTranslations: async () => getEntries(),

	clearTranslations: async (_data, { backgroundContext }) => {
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
};
