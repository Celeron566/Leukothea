import { describe, expect, test } from 'vitest';

import {
	parseDictionaryEnvelope,
	serializeDictionaryEnvelope,
	serializeDictionaryEnvelopeGzip,
} from './dictionaryEnvelope';

describe('dictionaryEnvelope', () => {
	const sampleEntries = [
		{
			timestamp: 1_730_000_000_000,
			translation: {
				from: 'en',
				to: 'zh',
				originalText: 'hello',
				translatedText: '你好',
			},
		},
	];

	const sampleEntriesWithTombstones = [
		{
			timestamp: 1_730_000_000_000,
			translation: {
				from: 'en',
				to: 'zh',
				originalText: 'hello',
				translatedText: '你好',
			},
			deletedAt: 1_730_000_500_000,
		},
		{
			timestamp: 1_730_000_100_000,
			translation: {
				from: 'en',
				to: 'de',
				originalText: 'world',
				translatedText: 'Welt',
			},
			translator: 'llm',
			updatedAt: 1_730_000_200_000,
		},
	];

	test('serialize + parse roundtrip (plain string JSON)', async () => {
		const text = serializeDictionaryEnvelope(
			sampleEntries,
			1_730_000_000_000,
			'7.0.12',
		);
		const parsed = await parseDictionaryEnvelope(text);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.envelope.version).toBe(1);
		expect(parsed.envelope.updatedAt).toBe(1_730_000_000_000);
		expect(parsed.envelope.extensionVersion).toBe('7.0.12');
		expect(parsed.envelope.entries).toEqual(sampleEntries);
	});

	test('serializeDictionaryEnvelopeGzip + parse roundtrip (gzipped binary)', async () => {
		const gzipBytes = await serializeDictionaryEnvelopeGzip(
			sampleEntries,
			1_730_000_000_000,
			'7.0.24',
		);
		expect(gzipBytes[0]).toBe(0x1f);
		expect(gzipBytes[1]).toBe(0x8b);

		const parsed = await parseDictionaryEnvelope(gzipBytes);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.envelope.version).toBe(1);
		expect(parsed.envelope.updatedAt).toBe(1_730_000_000_000);
		expect(parsed.envelope.extensionVersion).toBe('7.0.24');
		expect(parsed.envelope.entries).toEqual(sampleEntries);
	});

	test('serialize + parse roundtrip with tombstones and metadata (gzip)', async () => {
		const gzipBytes = await serializeDictionaryEnvelopeGzip(
			sampleEntriesWithTombstones,
			1_730_000_500_000,
			'7.0.24',
		);
		const parsed = await parseDictionaryEnvelope(gzipBytes);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.envelope.version).toBe(1);
		expect(parsed.envelope.updatedAt).toBe(1_730_000_500_000);
		expect(parsed.envelope.extensionVersion).toBe('7.0.24');
		expect(parsed.envelope.entries).toEqual(sampleEntriesWithTombstones);
	});

	test('parse accepts legacy uncompressed plain UTF-8 bytes', async () => {
		const text = serializeDictionaryEnvelope(
			sampleEntries,
			1_730_000_000_000,
			'7.0.12',
		);
		const utf8Bytes = new TextEncoder().encode(text);
		const parsed = await parseDictionaryEnvelope(utf8Bytes);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.envelope.entries).toEqual(sampleEntries);
	});

	test('parse rejects corrupted gzip data', async () => {
		const corruptedGzip = new Uint8Array([0x1f, 0x8b, 0x00, 0xff, 0xee, 0xdd]);
		const result = await parseDictionaryEnvelope(corruptedGzip);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error).toMatch(/decompress|gzip/i);
	});

	test('parse rejects invalid JSON and invalid entries', async () => {
		expect((await parseDictionaryEnvelope('not-json')).ok).toBe(false);

		const bad = JSON.stringify({
			version: 1,
			updatedAt: 1,
			extensionVersion: '7.0.12',
			entries: [{ no: 'good' }],
		});
		const result = await parseDictionaryEnvelope(bad);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.extensionVersion).toBe('7.0.12');
		expect(result.updatedAt).toBe(1);
	});

	test('parse accepts empty entries array', async () => {
		const text = serializeDictionaryEnvelope([], 100, '7.0.12');
		const parsed = await parseDictionaryEnvelope(text);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.envelope.entries).toEqual([]);
	});

	test('parse rejects missing entries field', async () => {
		const text = JSON.stringify({
			version: 1,
			updatedAt: 1,
			extensionVersion: '7.0.12',
		});
		const result = await parseDictionaryEnvelope(text);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error).toMatch(/missing entries/i);
	});
});
