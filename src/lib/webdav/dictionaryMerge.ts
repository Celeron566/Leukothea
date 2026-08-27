import { ITranslationEntry } from '../../requests/backend/translations/data';
import { ITranslation } from '../../types/translation/Translation';

export const DEFAULT_TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type DictionaryTombstone = {
	translation: ITranslation;
	timestamp: number;
	deletedAt: number;
	translator?: string;
};

export type DictionaryEnvelopeEntry = ITranslationEntry & {
	deletedAt?: number | null;
	updatedAt?: number;
};

export type MergeDictionaryEntriesInput = {
	localActive: ITranslationEntry[];
	localTombstones?: Record<string, DictionaryTombstone> | DictionaryTombstone[];
	remoteEntries: DictionaryEnvelopeEntry[];
	now?: number;
	tombstoneTtlMs?: number;
};

export type MergeDictionaryEntriesResult = {
	mergedActive: ITranslationEntry[];
	mergedTombstones: Record<string, DictionaryTombstone>;
	remoteEnvelopeEntries: DictionaryEnvelopeEntry[];
	localChanged: boolean;
	remoteChanged: boolean;
};

/**
 * Generate a deterministic canonical key for a translation entry.
 */
export const getTranslationKey = (translation: ITranslation): string =>
	`${translation.from}\0${translation.to}\0${translation.originalText}\0${translation.translatedText}`;

type EntryState =
	| {
			type: 'active';
			timestamp: number;
			translation: ITranslation;
			translator?: string;
	  }
	| {
			type: 'tombstone';
			timestamp: number;
			deletedAt: number;
			translation: ITranslation;
			translator?: string;
	  };

const areTranslationsEqual = (a: ITranslation, b: ITranslation): boolean =>
	a.from === b.from &&
	a.to === b.to &&
	a.originalText === b.originalText &&
	a.translatedText === b.translatedText;

const areActiveEntriesEqual = (a: ITranslationEntry, b: ITranslationEntry): boolean =>
	a.timestamp === b.timestamp &&
	(a.translator ?? undefined) === (b.translator ?? undefined) &&
	areTranslationsEqual(a.translation, b.translation);

const areTombstonesEqual = (a: DictionaryTombstone, b: DictionaryTombstone): boolean =>
	a.timestamp === b.timestamp &&
	a.deletedAt === b.deletedAt &&
	(a.translator ?? undefined) === (b.translator ?? undefined) &&
	areTranslationsEqual(a.translation, b.translation);

/**
 * 3-way merge algorithm for dictionary entries with tombstones.
 * Resolves local active entries, local tombstones, and remote snapshot entries deterministically.
 */
export const mergeDictionaryEntries = (
	input: MergeDictionaryEntriesInput,
): MergeDictionaryEntriesResult => {
	const now = input.now ?? Date.now();
	const ttlMs = input.tombstoneTtlMs ?? DEFAULT_TOMBSTONE_TTL_MS;

	// 1. Build map of local states
	const localMap = new Map<string, EntryState>();
	const originalLocalTombstones: Record<string, DictionaryTombstone> = {};

	// Index local active entries (if duplicates exist, latest timestamp wins)
	for (const entry of input.localActive) {
		const key = getTranslationKey(entry.translation);
		const existing = localMap.get(key);
		if (!existing || entry.timestamp > existing.timestamp) {
			localMap.set(key, {
				type: 'active',
				timestamp: entry.timestamp,
				translation: entry.translation,
				translator: entry.translator,
			});
		}
	}

	// Index local tombstones
	const rawLocalTombstones = input.localTombstones;
	const localTombstoneList: DictionaryTombstone[] = Array.isArray(rawLocalTombstones)
		? rawLocalTombstones
		: rawLocalTombstones != null
			? Object.values(rawLocalTombstones)
			: [];

	for (const tombstone of localTombstoneList) {
		const key = getTranslationKey(tombstone.translation);
		originalLocalTombstones[key] = tombstone;

		const existing = localMap.get(key);
		if (!existing) {
			localMap.set(key, {
				type: 'tombstone',
				timestamp: tombstone.timestamp,
				deletedAt: tombstone.deletedAt,
				translation: tombstone.translation,
				translator: tombstone.translator,
			});
		} else if (existing.type === 'active') {
			// If key exists in both active and tombstone, compare timestamp vs deletedAt
			if (tombstone.deletedAt > existing.timestamp) {
				localMap.set(key, {
					type: 'tombstone',
					timestamp: tombstone.timestamp,
					deletedAt: tombstone.deletedAt,
					translation: tombstone.translation,
					translator: tombstone.translator ?? existing.translator,
				});
			}
		} else if (existing.type === 'tombstone') {
			if (tombstone.deletedAt > existing.deletedAt) {
				localMap.set(key, {
					type: 'tombstone',
					timestamp: Math.max(tombstone.timestamp, existing.timestamp),
					deletedAt: tombstone.deletedAt,
					translation: tombstone.translation,
					translator: tombstone.translator ?? existing.translator,
				});
			}
		}
	}

	// 2. Build map of remote states
	const remoteMap = new Map<string, EntryState>();
	for (const entry of input.remoteEntries) {
		const key = getTranslationKey(entry.translation);
		const isDeleted =
			entry.deletedAt !== undefined &&
			entry.deletedAt !== null &&
			typeof entry.deletedAt === 'number' &&
			entry.deletedAt > 0;

		const state: EntryState = isDeleted
			? {
					type: 'tombstone',
					timestamp: entry.timestamp,
					deletedAt: entry.deletedAt!,
					translation: entry.translation,
					translator: entry.translator,
				}
			: {
					type: 'active',
					timestamp: entry.timestamp,
					translation: entry.translation,
					translator: entry.translator,
				};

		const existing = remoteMap.get(key);
		if (!existing) {
			remoteMap.set(key, state);
		} else if (state.type === 'active' && existing.type === 'active') {
			if (state.timestamp > existing.timestamp) {
				remoteMap.set(key, state);
			}
		} else if (state.type === 'tombstone' && existing.type === 'tombstone') {
			if (state.deletedAt > existing.deletedAt) {
				remoteMap.set(key, {
					...state,
					timestamp: Math.max(state.timestamp, existing.timestamp),
				});
			}
		} else if (state.type === 'active' && existing.type === 'tombstone') {
			if (state.timestamp >= existing.deletedAt) {
				remoteMap.set(key, state);
			}
		} else if (state.type === 'tombstone' && existing.type === 'active') {
			if (state.deletedAt > existing.timestamp) {
				remoteMap.set(key, state);
			}
		}
	}

	// 3. Merge all keys
	const allKeys = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
	const mergedActiveMap = new Map<string, ITranslationEntry>();
	const mergedTombstoneMap = new Map<string, DictionaryTombstone>();

	for (const key of allKeys) {
		const local = localMap.get(key);
		const remote = remoteMap.get(key);

		if (local && remote) {
			if (local.type === 'active' && remote.type === 'active') {
				// Both active -> newer timestamp wins, prefer defined translator
				const winner =
					local.timestamp >= remote.timestamp
						? {
								timestamp: local.timestamp,
								translation: local.translation,
								translator: local.translator ?? remote.translator,
							}
						: {
								timestamp: remote.timestamp,
								translation: remote.translation,
								translator: remote.translator ?? local.translator,
							};
				mergedActiveMap.set(key, winner);
			} else if (local.type === 'active' && remote.type === 'tombstone') {
				// Local active vs Remote tombstone
				if (local.timestamp >= remote.deletedAt) {
					// Local addition / resurrection wins
					mergedActiveMap.set(key, {
						timestamp: local.timestamp,
						translation: local.translation,
						translator: local.translator ?? remote.translator,
					});
				} else {
					// Remote deletion wins
					const isExpired = now - remote.deletedAt > ttlMs;
					if (!isExpired) {
						mergedTombstoneMap.set(key, {
							timestamp: Math.max(local.timestamp, remote.timestamp),
							deletedAt: remote.deletedAt,
							translation: local.translation,
							translator: local.translator ?? remote.translator,
						});
					}
				}
			} else if (local.type === 'tombstone' && remote.type === 'active') {
				// Local tombstone vs Remote active
				if (remote.timestamp >= local.deletedAt) {
					// Remote addition / resurrection wins
					mergedActiveMap.set(key, {
						timestamp: remote.timestamp,
						translation: remote.translation,
						translator: remote.translator ?? local.translator,
					});
				} else {
					// Local deletion wins
					const isExpired = now - local.deletedAt > ttlMs;
					if (!isExpired) {
						mergedTombstoneMap.set(key, {
							timestamp: Math.max(local.timestamp, remote.timestamp),
							deletedAt: local.deletedAt,
							translation: remote.translation,
							translator: remote.translator ?? local.translator,
						});
					}
				}
			} else if (local.type === 'tombstone' && remote.type === 'tombstone') {
				// Both tombstones -> latest deletedAt wins
				const winningDeletedAt = Math.max(local.deletedAt, remote.deletedAt);
				const isExpired = now - winningDeletedAt > ttlMs;
				if (!isExpired) {
					mergedTombstoneMap.set(key, {
						timestamp: Math.max(local.timestamp, remote.timestamp),
						deletedAt: winningDeletedAt,
						translation: local.translation,
						translator: local.translator ?? remote.translator,
					});
				}
			}
		} else if (local && !remote) {
			if (local.type === 'active') {
				mergedActiveMap.set(key, {
					timestamp: local.timestamp,
					translation: local.translation,
					translator: local.translator,
				});
			} else {
				// Local tombstone only
				const isExpired = now - local.deletedAt > ttlMs;
				if (!isExpired) {
					mergedTombstoneMap.set(key, {
						timestamp: local.timestamp,
						deletedAt: local.deletedAt,
						translation: local.translation,
						translator: local.translator,
					});
				}
			}
		} else if (!local && remote) {
			if (remote.type === 'active') {
				mergedActiveMap.set(key, {
					timestamp: remote.timestamp,
					translation: remote.translation,
					translator: remote.translator,
				});
			} else {
				// Remote tombstone only
				const isExpired = now - remote.deletedAt > ttlMs;
				if (!isExpired) {
					mergedTombstoneMap.set(key, {
						timestamp: remote.timestamp,
						deletedAt: remote.deletedAt,
						translation: remote.translation,
						translator: remote.translator,
					});
				}
			}
		}
	}

	// 4. Build output structures
	const mergedActive = Array.from(mergedActiveMap.values()).sort(
		(a, b) => a.timestamp - b.timestamp,
	);

	const mergedTombstones: Record<string, DictionaryTombstone> = {};
	for (const [key, tombstone] of mergedTombstoneMap.entries()) {
		mergedTombstones[key] = tombstone;
	}

	const remoteEnvelopeEntries: DictionaryEnvelopeEntry[] = [
		...mergedActive.map((entry) => {
			const res: DictionaryEnvelopeEntry = {
				timestamp: entry.timestamp,
				translation: entry.translation,
			};
			if (entry.translator !== undefined) {
				res.translator = entry.translator;
			}
			return res;
		}),
		...Array.from(mergedTombstoneMap.values()).map((tombstone) => {
			const res: DictionaryEnvelopeEntry = {
				timestamp: tombstone.timestamp,
				translation: tombstone.translation,
				deletedAt: tombstone.deletedAt,
			};
			if (tombstone.translator !== undefined) {
				res.translator = tombstone.translator;
			}
			return res;
		}),
	].sort((a, b) => a.timestamp - b.timestamp);

	// 5. Determine localChanged and remoteChanged flags

	// Check if local active entries changed
	let localActiveChanged = input.localActive.length !== mergedActive.length;
	if (!localActiveChanged) {
		// Compare entries
		for (const entry of input.localActive) {
			const key = getTranslationKey(entry.translation);
			const merged = mergedActiveMap.get(key);
			if (!merged || !areActiveEntriesEqual(entry, merged)) {
				localActiveChanged = true;
				break;
			}
		}
	}

	// Check if local tombstones changed
	const originalLocalTombstoneKeys = Object.keys(originalLocalTombstones);
	const mergedTombstoneKeys = Object.keys(mergedTombstones);
	let localTombstonesChanged =
		originalLocalTombstoneKeys.length !== mergedTombstoneKeys.length;
	if (!localTombstonesChanged) {
		for (const key of originalLocalTombstoneKeys) {
			const orig = originalLocalTombstones[key];
			const merged = mergedTombstones[key];
			if (!orig || !merged || !areTombstonesEqual(orig, merged)) {
				localTombstonesChanged = true;
				break;
			}
		}
	}

	const localChanged = localActiveChanged || localTombstonesChanged;

	// Check if remote entries changed
	let remoteChanged = input.remoteEntries.length !== remoteEnvelopeEntries.length;
	if (!remoteChanged) {
		for (const remoteEntry of input.remoteEntries) {
			const key = getTranslationKey(remoteEntry.translation);
			const isRemoteDeleted =
				remoteEntry.deletedAt !== undefined &&
				remoteEntry.deletedAt !== null &&
				typeof remoteEntry.deletedAt === 'number' &&
				remoteEntry.deletedAt > 0;

			if (isRemoteDeleted) {
				const mergedTomb = mergedTombstones[key];
				if (
					!mergedTomb ||
					mergedTomb.deletedAt !== remoteEntry.deletedAt ||
					mergedTomb.timestamp !== remoteEntry.timestamp ||
					(mergedTomb.translator ?? undefined) !==
						(remoteEntry.translator ?? undefined)
				) {
					remoteChanged = true;
					break;
				}
			} else {
				const mergedAct = mergedActiveMap.get(key);
				if (
					!mergedAct ||
					mergedAct.timestamp !== remoteEntry.timestamp ||
					(mergedAct.translator ?? undefined) !==
						(remoteEntry.translator ?? undefined)
				) {
					remoteChanged = true;
					break;
				}
			}
		}
	}

	return {
		mergedActive,
		mergedTombstones,
		remoteEnvelopeEntries,
		localChanged,
		remoteChanged,
	};
};
