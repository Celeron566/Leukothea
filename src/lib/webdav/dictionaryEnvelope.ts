import { z } from 'zod';

import { ITranslationEntry } from '../../app/Background/Dictionary/data';
import { TranslationSchema } from '../../types/translation/Translation';

import { decodeStruct } from '../types';
import { compressGzip, decodePayload } from './compression';

export const DICTIONARY_ENVELOPE_VERSION = 1;

export type DictionaryEnvelopeEntry = ITranslationEntry & {
	deletedAt?: number | null;
	updatedAt?: number;
};

export type DictionaryEnvelope = {
	version: number;
	updatedAt: number;
	extensionVersion: string;
	entries: DictionaryEnvelopeEntry[];
};

export type ParseDictionaryEnvelopeResult =
	| { ok: true; envelope: DictionaryEnvelope }
	| { ok: false; error: string; extensionVersion?: string; updatedAt?: number };

export const DictionaryEnvelopeEntrySchema = z
	.object({
		translation: TranslationSchema,
		timestamp: z.number(),
		translator: z.string().optional(),
		deletedAt: z.union([z.number(), z.null()]).optional(),
		updatedAt: z.number().optional(),
	})
	.describe('DictionaryEnvelopeEntry');

export const DictionaryEnvelopeEntryType = DictionaryEnvelopeEntrySchema;

const DictionaryEnvelopeEntriesSchema = z.array(DictionaryEnvelopeEntrySchema);

/**
 * Serialize dictionary entries into the remote envelope JSON string.
 * IndexedDB primary keys are never included — only entry payloads and tombstone metadata.
 */
export const serializeDictionaryEnvelope = (
	entries: DictionaryEnvelopeEntry[],
	updatedAt: number,
	extensionVersion: string,
): string => {
	const envelope: DictionaryEnvelope = {
		version: DICTIONARY_ENVELOPE_VERSION,
		updatedAt,
		extensionVersion,
		entries,
	};
	return JSON.stringify(envelope);
};

/**
 * Serialize dictionary entries into a gzip-compressed remote envelope binary payload.
 */
export const serializeDictionaryEnvelopeGzip = async (
	entries: DictionaryEnvelopeEntry[],
	updatedAt: number,
	extensionVersion: string,
): Promise<Uint8Array> => {
	const jsonText = serializeDictionaryEnvelope(entries, updatedAt, extensionVersion);
	return await compressGzip(jsonText);
};

/**
 * Parse remote dictionary envelope (string, plain UTF-8 bytes, or gzipped bytes)
 * and validate entries with Zod.
 */
export const parseDictionaryEnvelope = async (
	input: string | ArrayBufferView | ArrayBufferLike,
): Promise<ParseDictionaryEnvelopeResult> => {
	let text: string;
	try {
		text = await decodePayload(input);
	} catch {
		return { ok: false, error: 'Failed to decompress remote dictionary gzip data' };
	}

	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, error: 'Remote dictionary file is not valid JSON' };
	}

	if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
		return { ok: false, error: 'Remote dictionary envelope must be an object' };
	}

	const obj = raw as Record<string, unknown>;
	const version = obj.version;
	const updatedAt = obj.updatedAt;
	const extensionVersion =
		typeof obj.extensionVersion === 'string' ? obj.extensionVersion : undefined;

	if (typeof version !== 'number' || !Number.isFinite(version)) {
		return {
			ok: false,
			error: 'Remote dictionary envelope missing numeric version',
			extensionVersion,
		};
	}

	if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) {
		return {
			ok: false,
			error: 'Remote dictionary envelope missing numeric updatedAt',
			extensionVersion,
		};
	}

	if (!('entries' in obj)) {
		return {
			ok: false,
			error: 'Remote dictionary envelope missing entries',
			extensionVersion,
			updatedAt,
		};
	}

	const decoded = decodeStruct(DictionaryEnvelopeEntriesSchema, obj.entries);
	if (decoded.errors !== null) {
		return {
			ok: false,
			error: 'Remote dictionary entries failed validation',
			extensionVersion,
			updatedAt,
		};
	}

	return {
		ok: true,
		envelope: {
			version,
			updatedAt,
			extensionVersion: extensionVersion ?? '0.0.0',
			entries: decoded.data,
		},
	};
};
