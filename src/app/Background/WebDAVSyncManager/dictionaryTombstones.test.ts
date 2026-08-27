import { beforeEach, describe, expect, test } from 'vitest';
import browser from 'webextension-polyfill';

import { clearAllMocks } from '../../../lib/tests';
import { ITranslation } from '../../../types/translation/Translation';

import {
	DICTIONARY_TOMBSTONES_KEY,
	flushDictionaryTombstonesWrites,
	getDictionaryTombstones,
	pruneDictionaryTombstones,
	recordDictionaryTombstone,
	recordDictionaryTombstones,
	removeDictionaryTombstone,
	setDictionaryTombstones,
} from './dictionaryTombstones';

describe('dictionaryTombstones', () => {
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

	beforeEach(async () => {
		await flushDictionaryTombstonesWrites();
		await clearAllMocks();
		await browser.storage.local.remove(DICTIONARY_TOMBSTONES_KEY);
	});

	test('returns empty object when no tombstones exist', async () => {
		const result = await getDictionaryTombstones();
		expect(result).toEqual({});
	});

	test('records single tombstone and reads it back', async () => {
		await recordDictionaryTombstone({
			translation: wordHello,
			timestamp: 1000,
			deletedAt: 2000,
			translator: 'llm',
		});

		const tombstones = await getDictionaryTombstones();
		const key = 'en\0zh\0hello\0你好';
		expect(tombstones[key]).toBeDefined();
		expect(tombstones[key]?.timestamp).toBe(1000);
		expect(tombstones[key]?.deletedAt).toBe(2000);
		expect(tombstones[key]?.translator).toBe('llm');
	});

	test('records multiple tombstones in batch', async () => {
		await recordDictionaryTombstones([
			{
				translation: wordHello,
				timestamp: 1000,
				deletedAt: 2000,
			},
			{
				translation: wordWorld,
				timestamp: 1500,
				deletedAt: 2500,
			},
		]);

		const tombstones = await getDictionaryTombstones();
		expect(Object.keys(tombstones)).toHaveLength(2);
		expect(tombstones['en\0zh\0hello\0你好']?.deletedAt).toBe(2000);
		expect(tombstones['en\0zh\0world\0世界']?.deletedAt).toBe(2500);
	});

	test('removes tombstone on word resurrection', async () => {
		await recordDictionaryTombstone({
			translation: wordHello,
			timestamp: 1000,
			deletedAt: 2000,
		});

		let tombstones = await getDictionaryTombstones();
		expect(Object.keys(tombstones)).toHaveLength(1);

		await removeDictionaryTombstone(wordHello);

		tombstones = await getDictionaryTombstones();
		expect(Object.keys(tombstones)).toHaveLength(0);
	});

	test('prunes tombstones older than TTL', async () => {
		const now = 100_000_000;
		const expiredDeletedAt = now - 35 * 24 * 60 * 60 * 1000;
		const activeDeletedAt = now - 5 * 24 * 60 * 60 * 1000;

		await setDictionaryTombstones({
			'en\0zh\0hello\0你好': {
				translation: wordHello,
				timestamp: 1000,
				deletedAt: expiredDeletedAt,
			},
			'en\0zh\0world\0世界': {
				translation: wordWorld,
				timestamp: 2000,
				deletedAt: activeDeletedAt,
			},
		});

		const remaining = await pruneDictionaryTombstones(now);
		expect(Object.keys(remaining)).toHaveLength(1);
		expect(remaining['en\0zh\0world\0世界']).toBeDefined();
		expect(remaining['en\0zh\0hello\0你好']).toBeUndefined();

		const fromStorage = await getDictionaryTombstones();
		expect(fromStorage).toEqual(remaining);
	});
});
