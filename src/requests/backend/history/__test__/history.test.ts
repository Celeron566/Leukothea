import * as IDB from 'idb';

import { clearAllMocks } from '../../../../lib/tests';
import { MAX_HISTORY_ENTRIES, TRANSLATION_ORIGIN } from '../constants';
import * as historyStore from '../data';
import { HistoryEntry } from '../data';

beforeEach(() => {
	historyStore.closeDB();
	clearAllMocks();
});

afterEach(() => {
	historyStore.closeDB();
});

const createHistoryEntry = (index: number, timestamp = index * 1000): HistoryEntry => ({
	timestamp,
	origin: TRANSLATION_ORIGIN.SELECTED_TEXT,
	translation: {
		from: 'en',
		to: 'es',
		originalText: `text ${index}`,
		translatedText: `texto ${index}`,
	},
});

describe('history data store', () => {
	test('insert up to MAX_HISTORY_ENTRIES without eviction', async () => {
		for (let i = 1; i <= MAX_HISTORY_ENTRIES; i++) {
			const id = await historyStore.addEntry(createHistoryEntry(i));
			expect(id).toBe(i);
		}

		const entriesAsc = await historyStore.getEntries({ options: { order: 'asc' } });
		expect(entriesAsc).toHaveLength(MAX_HISTORY_ENTRIES);
		expect(entriesAsc[0].key).toBe(1);
		expect(entriesAsc[0].data.translation.originalText).toBe('text 1');
		expect(entriesAsc[MAX_HISTORY_ENTRIES - 1].key).toBe(MAX_HISTORY_ENTRIES);
		expect(entriesAsc[MAX_HISTORY_ENTRIES - 1].data.translation.originalText).toBe(
			`text ${MAX_HISTORY_ENTRIES}`,
		);

		const entriesDesc = await historyStore.getEntries({ options: { order: 'desc' } });
		expect(entriesDesc).toHaveLength(MAX_HISTORY_ENTRIES);
		expect(entriesDesc[0].key).toBe(MAX_HISTORY_ENTRIES);
		expect(entriesDesc[MAX_HISTORY_ENTRIES - 1].key).toBe(1);
	});

	test('FIFO eviction when exceeding MAX_HISTORY_ENTRIES', async () => {
		for (let i = 1; i <= MAX_HISTORY_ENTRIES; i++) {
			await historyStore.addEntry(createHistoryEntry(i));
		}

		// Add 101st entry
		const id101 = await historyStore.addEntry(createHistoryEntry(101));
		expect(id101).toBe(101);

		const entries = await historyStore.getEntries({ options: { order: 'asc' } });
		expect(entries).toHaveLength(MAX_HISTORY_ENTRIES);

		// Entry 1 should be evicted; oldest entry is now 2
		expect(entries[0].key).toBe(2);
		expect(entries[0].data.translation.originalText).toBe('text 2');
		expect(entries[entries.length - 1].key).toBe(101);
		expect(entries[entries.length - 1].data.translation.originalText).toBe(
			'text 101',
		);

		// Add 102nd entry
		const id102 = await historyStore.addEntry(createHistoryEntry(102));
		expect(id102).toBe(102);

		const entriesAfter102 = await historyStore.getEntries({
			options: { order: 'asc' },
		});
		expect(entriesAfter102).toHaveLength(MAX_HISTORY_ENTRIES);
		expect(entriesAfter102[0].key).toBe(3);
		expect(entriesAfter102[entriesAfter102.length - 1].key).toBe(102);
	});

	test('multi-item eviction when database starts with excess entries', async () => {
		// Populate DB directly with 105 entries (e.g. legacy data before cap)
		const db = await IDB.openDB<historyStore.DBSchema>('translationsHistory', 1, {
			upgrade(db) {
				db.createObjectStore('translationsHistory', {
					keyPath: 'id',
					autoIncrement: true,
				});
			},
		});

		for (let i = 1; i <= 105; i++) {
			await db.add('translationsHistory', createHistoryEntry(i));
		}
		db.close();

		// Add 106th entry through historyStore.addEntry
		await historyStore.addEntry(createHistoryEntry(106));

		const entries = await historyStore.getEntries({ options: { order: 'asc' } });
		expect(entries).toHaveLength(MAX_HISTORY_ENTRIES);

		// Entries 1 through 6 should have been pruned; oldest is now 7
		expect(entries[0].key).toBe(7);
		expect(entries[0].data.translation.originalText).toBe('text 7');
		expect(entries[entries.length - 1].key).toBe(106);
		expect(entries[entries.length - 1].data.translation.originalText).toBe(
			'text 106',
		);
	});

	test('CRUD operations: search, pagination, deleteEntry, and flush', async () => {
		await historyStore.addEntry({
			timestamp: 1000,
			origin: TRANSLATION_ORIGIN.SELECTED_TEXT,
			translation: {
				from: 'en',
				to: 'es',
				originalText: 'apple',
				translatedText: 'manzana',
			},
		});
		await historyStore.addEntry({
			timestamp: 2000,
			origin: TRANSLATION_ORIGIN.USER_INPUT,
			translation: {
				from: 'en',
				to: 'es',
				originalText: 'banana',
				translatedText: 'plátano',
			},
		});
		await historyStore.addEntry({
			timestamp: 3000,
			origin: TRANSLATION_ORIGIN.SELECTED_TEXT,
			translation: {
				from: 'en',
				to: 'es',
				originalText: 'orange apple',
				translatedText: 'naranja manzana',
			},
		});

		// Search
		const searchResults = await historyStore.getEntries({ search: 'apple' });
		expect(searchResults).toHaveLength(2);

		// Limit and pagination
		const limitedEntries = await historyStore.getEntries({
			limit: 2,
			options: { order: 'asc' },
		});
		expect(limitedEntries).toHaveLength(2);
		expect(limitedEntries[0].data.translation.originalText).toBe('apple');
		expect(limitedEntries[1].data.translation.originalText).toBe('banana');

		// Offset pagination
		const offsetEntries = await historyStore.getEntries({
			from: 1,
			limit: 1,
			options: { order: 'asc' },
		});
		expect(offsetEntries).toHaveLength(1);
		expect(offsetEntries[0].data.translation.originalText).toBe('banana');

		// Delete single entry
		await historyStore.deleteEntry(2);
		const remaining = await historyStore.getEntries({ options: { order: 'asc' } });
		expect(remaining).toHaveLength(2);
		expect(remaining.map((e) => e.key)).toEqual([1, 3]);

		// Flush all entries
		await historyStore.flush();
		const afterFlush = await historyStore.getEntries({});
		expect(afterFlush).toHaveLength(0);
	});
});
