import browser from 'webextension-polyfill';

import { decodeStruct, type } from '../../../lib/types';
import {
	DEFAULT_TOMBSTONE_TTL_MS,
	DictionaryTombstone,
	getTranslationKey,
} from '../../../lib/webdav/dictionaryMerge';
import { ITranslation, TranslationType } from '../../../types/translation/Translation';

export const DICTIONARY_TOMBSTONES_KEY = 'dictionaryTombstones';

export type { DictionaryTombstone };
export type DictionaryTombstonesRecord = Record<string, DictionaryTombstone>;

const DictionaryTombstoneCodec = type.intersection([
	type.type({
		translation: TranslationType,
		timestamp: type.number,
		deletedAt: type.number,
	}),
	type.partial({
		translator: type.union([type.string, type.undefined]),
	}),
]);

const DictionaryTombstonesRecordCodec = type.record(
	type.string,
	DictionaryTombstoneCodec,
);

let dictionaryTombstonesWriteChain: Promise<unknown> = Promise.resolve();

/**
 * Read local dictionary tombstones from browser.storage.local.
 */
export const getDictionaryTombstones = async (): Promise<DictionaryTombstonesRecord> => {
	const { [DICTIONARY_TOMBSTONES_KEY]: raw } = await browser.storage.local.get(
		DICTIONARY_TOMBSTONES_KEY,
	);

	if (
		raw === undefined ||
		raw === null ||
		typeof raw !== 'object' ||
		Array.isArray(raw)
	) {
		return {};
	}

	const decoded = decodeStruct(DictionaryTombstonesRecordCodec, raw);
	if (decoded.errors !== null) {
		return {};
	}

	return decoded.data;
};

/**
 * Atomically replace local dictionary tombstones in browser.storage.local.
 */
export const setDictionaryTombstones = async (
	tombstones: DictionaryTombstonesRecord,
): Promise<DictionaryTombstonesRecord> => {
	const run = async (): Promise<DictionaryTombstonesRecord> => {
		await browser.storage.local.set({ [DICTIONARY_TOMBSTONES_KEY]: tombstones });
		return tombstones;
	};

	const result = dictionaryTombstonesWriteChain.then(run, run);
	dictionaryTombstonesWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	return result;
};

/**
 * Record a tombstone for a deleted dictionary entry.
 */
export const recordDictionaryTombstone = async (entry: {
	translation: ITranslation;
	timestamp: number;
	deletedAt?: number;
	translator?: string;
}): Promise<void> => {
	const run = async (): Promise<void> => {
		const current = await getDictionaryTombstones();
		const key = getTranslationKey(entry.translation);
		const tombstone: DictionaryTombstone = {
			translation: entry.translation,
			timestamp: entry.timestamp,
			deletedAt: entry.deletedAt ?? Date.now(),
		};
		if (entry.translator !== undefined) {
			tombstone.translator = entry.translator;
		}

		current[key] = tombstone;
		await browser.storage.local.set({ [DICTIONARY_TOMBSTONES_KEY]: current });
	};

	const result = dictionaryTombstonesWriteChain.then(run, run);
	dictionaryTombstonesWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	await result;
};

/**
 * Record multiple tombstones (e.g. on clear dictionary).
 */
export const recordDictionaryTombstones = async (
	entries: {
		translation: ITranslation;
		timestamp: number;
		deletedAt?: number;
		translator?: string;
	}[],
): Promise<void> => {
	if (entries.length === 0) return;

	const run = async (): Promise<void> => {
		const current = await getDictionaryTombstones();
		const now = Date.now();

		for (const entry of entries) {
			const key = getTranslationKey(entry.translation);
			const tombstone: DictionaryTombstone = {
				translation: entry.translation,
				timestamp: entry.timestamp,
				deletedAt: entry.deletedAt ?? now,
			};
			if (entry.translator !== undefined) {
				tombstone.translator = entry.translator;
			}
			current[key] = tombstone;
		}

		await browser.storage.local.set({ [DICTIONARY_TOMBSTONES_KEY]: current });
	};

	const result = dictionaryTombstonesWriteChain.then(run, run);
	dictionaryTombstonesWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	await result;
};

/**
 * Remove a tombstone when a translation is added / resurrected locally.
 */
export const removeDictionaryTombstone = async (
	translation: ITranslation,
): Promise<void> => {
	const run = async (): Promise<void> => {
		const current = await getDictionaryTombstones();
		const key = getTranslationKey(translation);
		if (current[key] !== undefined) {
			delete current[key];
			await browser.storage.local.set({ [DICTIONARY_TOMBSTONES_KEY]: current });
		}
	};

	const result = dictionaryTombstonesWriteChain.then(run, run);
	dictionaryTombstonesWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	await result;
};

/**
 * Prune tombstones older than ttlMs (defaults to 30 days).
 */
export const pruneDictionaryTombstones = async (
	now: number = Date.now(),
	ttlMs: number = DEFAULT_TOMBSTONE_TTL_MS,
): Promise<DictionaryTombstonesRecord> => {
	const run = async (): Promise<DictionaryTombstonesRecord> => {
		const current = await getDictionaryTombstones();
		let changed = false;
		const next: DictionaryTombstonesRecord = {};

		for (const [key, tombstone] of Object.entries(current)) {
			if (now - tombstone.deletedAt <= ttlMs) {
				next[key] = tombstone;
			} else {
				changed = true;
			}
		}

		if (changed) {
			await browser.storage.local.set({ [DICTIONARY_TOMBSTONES_KEY]: next });
		}
		return next;
	};

	const result = dictionaryTombstonesWriteChain.then(run, run);
	dictionaryTombstonesWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	return result;
};

/**
 * Flush all queued tombstone writes (for testing).
 */
export const flushDictionaryTombstonesWrites = async (): Promise<void> => {
	await dictionaryTombstonesWriteChain;
};
