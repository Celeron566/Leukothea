import { describe, expect, test } from 'vitest';

import { compressGzip, decodePayload, decompressGzip, isGzip } from './compression';

describe('compression', () => {
	const sampleJson = JSON.stringify({
		version: 1,
		updatedAt: 1_730_000_000_000,
		extensionVersion: '7.0.24',
		entries: [
			{
				timestamp: 1_730_000_000_000,
				translation: {
					from: 'en',
					to: 'zh',
					originalText: 'hello world',
					translatedText: '你好世界',
				},
			},
			{
				timestamp: 1_730_000_100_000,
				translation: {
					from: 'en',
					to: 'de',
					originalText: 'hello world',
					translatedText: 'Hallo Welt',
				},
				translator: 'llm',
			},
		],
	});

	describe('isGzip', () => {
		test('returns true for gzip magic bytes 0x1F 0x8B', () => {
			const gzipBytes = new Uint8Array([0x1f, 0x8b, 0x08, 0x00]);
			expect(isGzip(gzipBytes)).toBe(true);
			expect(isGzip(gzipBytes.buffer)).toBe(true);
		});

		test('returns false for plain UTF-8 bytes', () => {
			const utf8Bytes = new TextEncoder().encode('{"ok": true}');
			expect(isGzip(utf8Bytes)).toBe(false);
			expect(isGzip(utf8Bytes.buffer)).toBe(false);
		});

		test('returns false for short byte arrays (< 2 bytes)', () => {
			expect(isGzip(new Uint8Array([]))).toBe(false);
			expect(isGzip(new Uint8Array([0x1f]))).toBe(false);
		});

		test('returns false for non-gzip arbitrary binary data', () => {
			const randomBytes = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
			expect(isGzip(randomBytes)).toBe(false);
		});
	});

	describe('compressGzip and decompressGzip', () => {
		test('roundtrip compresses and decompresses text correctly', async () => {
			const compressed = await compressGzip(sampleJson);
			expect(isGzip(compressed)).toBe(true);
			expect(compressed[0]).toBe(0x1f);
			expect(compressed[1]).toBe(0x8b);

			const decompressed = await decompressGzip(compressed);
			expect(decompressed).toBe(sampleJson);
		});

		test('decompressGzip accepts ArrayBuffer', async () => {
			const compressed = await compressGzip(sampleJson);
			const decompressed = await decompressGzip(compressed.buffer);
			expect(decompressed).toBe(sampleJson);
		});

		test('compressGzip achieves compression on repetitive payload', async () => {
			const largeJson = JSON.stringify({
				entries: Array.from({ length: 50 }, (_, i) => ({
					timestamp: 1_730_000_000_000 + i,
					translation: {
						from: 'en',
						to: 'zh',
						originalText: `word number ${i} with repetitive sentence structure`,
						translatedText: `第 ${i} 个单词，具有重复的句子结构`,
					},
				})),
			});

			const rawBytes = new TextEncoder().encode(largeJson);
			const compressed = await compressGzip(largeJson);
			expect(compressed.length).toBeLessThan(rawBytes.length * 0.5);

			const decompressed = await decompressGzip(compressed);
			expect(decompressed).toBe(largeJson);
		});

		test('decompressGzip throws on corrupted gzip data', async () => {
			const corrupted = new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0xff, 0xff, 0xff]);
			await expect(decompressGzip(corrupted)).rejects.toThrow();
		});
	});

	describe('decodePayload', () => {
		test('returns plain string unchanged', async () => {
			const result = await decodePayload(sampleJson);
			expect(result).toBe(sampleJson);
		});

		test('decodes plain UTF-8 Uint8Array without decompression', async () => {
			const rawBytes = new TextEncoder().encode(sampleJson);
			const result = await decodePayload(rawBytes);
			expect(result).toBe(sampleJson);
		});

		test('decodes plain UTF-8 ArrayBuffer without decompression', async () => {
			const rawBytes = new TextEncoder().encode(sampleJson);
			const result = await decodePayload(rawBytes.buffer);
			expect(result).toBe(sampleJson);
		});

		test('transparently decompresses gzipped Uint8Array', async () => {
			const compressed = await compressGzip(sampleJson);
			const result = await decodePayload(compressed);
			expect(result).toBe(sampleJson);
		});

		test('transparently decompresses gzipped ArrayBuffer', async () => {
			const compressed = await compressGzip(sampleJson);
			const result = await decodePayload(compressed.buffer);
			expect(result).toBe(sampleJson);
		});
	});
});
