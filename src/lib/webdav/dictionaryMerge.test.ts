import { describe, expect, test } from 'vitest';

import { ITranslation } from '../../types/translation/Translation';
import { ITranslationEntry } from '../../requests/backend/translations/data';

import {
	DEFAULT_TOMBSTONE_TTL_MS,
	DictionaryEnvelopeEntry,
	DictionaryTombstone,
	getTranslationKey,
	mergeDictionaryEntries,
} from './dictionaryMerge';

describe('dictionaryMerge', () => {
	const wordHello: ITranslation = {
		from: 'en',
		to: 'zh',
		originalText: 'hello',
		translatedText: '你好',
	};

	const wordWorld: ITranslation = {
		from: 'en',
		to: 'zh',
		originalText: 'world',
		translatedText: '世界',
	};

	const wordApple: ITranslation = {
		from: 'en',
		to: 'ja',
		originalText: 'apple',
		translatedText: 'りんご',
	};

	test('getTranslationKey produces deterministic canonical key', () => {
		const key1 = getTranslationKey(wordHello);
		const key2 = getTranslationKey({ ...wordHello });
		expect(key1).toBe('en\0zh\0hello\0你好');
		expect(key1).toBe(key2);
	});

	test('noop when local and remote active are identical', () => {
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 1000 },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 1000 },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 2000,
		});

		expect(result.localChanged).toBe(false);
		expect(result.remoteChanged).toBe(false);
		expect(result.mergedActive).toHaveLength(1);
		expect(result.mergedActive[0]?.translation.originalText).toBe('hello');
		expect(Object.keys(result.mergedTombstones)).toHaveLength(0);
		expect(result.remoteEnvelopeEntries).toHaveLength(1);
	});

	test('merges independent additions from both devices without data loss', () => {
		// Device A added hello; Device B added world
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 1000 },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordWorld, timestamp: 2000 },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 3000,
		});

		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(true);
		expect(result.mergedActive).toHaveLength(2);
		expect(result.mergedActive.map((e) => e.translation.originalText)).toEqual([
			'hello',
			'world',
		]);
		expect(
			result.remoteEnvelopeEntries.map((e) => e.translation.originalText),
		).toEqual(['hello', 'world']);
	});

	test('remote newer timestamp wins on active conflict', () => {
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 1000, translator: 'llm' },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 2000, translator: 'custom' },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 3000,
		});

		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(false);
		expect(result.mergedActive).toHaveLength(1);
		expect(result.mergedActive[0]?.timestamp).toBe(2000);
		expect(result.mergedActive[0]?.translator).toBe('custom');
	});

	test('local newer timestamp wins on active conflict', () => {
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 5000, translator: 'llm' },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 2000, translator: 'custom' },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 6000,
		});

		expect(result.localChanged).toBe(false);
		expect(result.remoteChanged).toBe(true);
		expect(result.mergedActive).toHaveLength(1);
		expect(result.mergedActive[0]?.timestamp).toBe(5000);
		expect(result.mergedActive[0]?.translator).toBe('llm');
	});

	test('local active vs remote tombstone: remote deletion wins when deletedAt > timestamp', () => {
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 1000 },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 1000, deletedAt: 2000 },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 3000,
		});

		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(false);
		expect(result.mergedActive).toHaveLength(0);
		const key = getTranslationKey(wordHello);
		expect(result.mergedTombstones[key]).toBeDefined();
		expect(result.mergedTombstones[key]?.deletedAt).toBe(2000);
	});

	test('local active vs remote tombstone: local addition wins when timestamp >= deletedAt (resurrected)', () => {
		const localActive: ITranslationEntry[] = [
			{ translation: wordHello, timestamp: 3000 },
		];
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 1000, deletedAt: 2000 },
		];

		const result = mergeDictionaryEntries({
			localActive,
			localTombstones: {},
			remoteEntries,
			now: 4000,
		});

		expect(result.localChanged).toBe(false);
		expect(result.remoteChanged).toBe(true);
		expect(result.mergedActive).toHaveLength(1);
		expect(result.mergedActive[0]?.timestamp).toBe(3000);
		expect(Object.keys(result.mergedTombstones)).toHaveLength(0);
	});

	test('local tombstone vs remote active: local deletion wins when deletedAt > timestamp', () => {
		const key = getTranslationKey(wordHello);
		const localTombstones: Record<string, DictionaryTombstone> = {
			[key]: {
				translation: wordHello,
				timestamp: 1000,
				deletedAt: 2500,
			},
		};
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 1000 },
		];

		const result = mergeDictionaryEntries({
			localActive: [],
			localTombstones,
			remoteEntries,
			now: 3000,
		});

		expect(result.localChanged).toBe(false);
		expect(result.remoteChanged).toBe(true);
		expect(result.mergedActive).toHaveLength(0);
		expect(result.mergedTombstones[key]?.deletedAt).toBe(2500);
	});

	test('local tombstone vs remote active: remote addition wins when timestamp >= deletedAt (resurrected)', () => {
		const key = getTranslationKey(wordHello);
		const localTombstones: Record<string, DictionaryTombstone> = {
			[key]: {
				translation: wordHello,
				timestamp: 1000,
				deletedAt: 2000,
			},
		};
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 3000 },
		];

		const result = mergeDictionaryEntries({
			localActive: [],
			localTombstones,
			remoteEntries,
			now: 4000,
		});

		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(false);
		expect(result.mergedActive).toHaveLength(1);
		expect(result.mergedActive[0]?.timestamp).toBe(3000);
		expect(Object.keys(result.mergedTombstones)).toHaveLength(0);
	});

	test('both tombstones merges with latest deletedAt', () => {
		const key = getTranslationKey(wordHello);
		const localTombstones: Record<string, DictionaryTombstone> = {
			[key]: {
				translation: wordHello,
				timestamp: 1000,
				deletedAt: 2000,
			},
		};
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordHello, timestamp: 1000, deletedAt: 2500 },
		];

		const result = mergeDictionaryEntries({
			localActive: [],
			localTombstones,
			remoteEntries,
			now: 3000,
		});

		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(false);
		expect(result.mergedTombstones[key]?.deletedAt).toBe(2500);
	});

	test('prunes expired tombstones past TTL', () => {
		const now = 100_000_000;
		const expiredDeletedAt = now - DEFAULT_TOMBSTONE_TTL_MS - 1000;
		const activeDeletedAt = now - 1000;

		const keyExpired = getTranslationKey(wordHello);
		const keyActive = getTranslationKey(wordWorld);

		const localTombstones: Record<string, DictionaryTombstone> = {
			[keyExpired]: {
				translation: wordHello,
				timestamp: 1000,
				deletedAt: expiredDeletedAt,
			},
		};
		const remoteEntries: DictionaryEnvelopeEntry[] = [
			{ translation: wordWorld, timestamp: 2000, deletedAt: activeDeletedAt },
		];

		const result = mergeDictionaryEntries({
			localActive: [],
			localTombstones,
			remoteEntries,
			now,
		});

		// Expired local tombstone should be pruned (localChanged = true)
		expect(result.mergedTombstones[keyExpired]).toBeUndefined();
		// Active remote tombstone should be kept and added to local (localChanged = true)
		expect(result.mergedTombstones[keyActive]).toBeDefined();
		expect(result.mergedTombstones[keyActive]?.deletedAt).toBe(activeDeletedAt);
		expect(result.localChanged).toBe(true);
		expect(result.remoteChanged).toBe(false);
	});

	test('supports legacy envelopes without deletedAt property', () => {
		const legacyRemote: DictionaryEnvelopeEntry[] = [
			{
				timestamp: 1500,
				translation: wordApple,
			},
		];

		const result = mergeDictionaryEntries({
			localActive: [{ timestamp: 1000, translation: wordHello }],
			localTombstones: {},
			remoteEntries: legacyRemote,
			now: 2000,
		});

		expect(result.mergedActive).toHaveLength(2);
		expect(result.mergedActive.map((e) => e.translation.originalText)).toEqual([
			'hello',
			'apple',
		]);
	});
});
