import { browser } from 'wxt/browser';
import { z } from 'zod';

import { decodeStruct } from '../../../lib/types';

export const CONFIG_SYNC_META_KEY = 'configSyncMeta';

export type ConfigSyncDirection = 'push' | 'pull' | 'none';

/** Manual recovery action the Options UI may offer after a failed sync. */
export type ConfigSyncRecovery = 'forcePushInvalidRemote';

export type ConfigSyncMeta = {
	lastLocalWriteAt: number;
	lastRemoteUpdatedAt: number;
	lastSyncAt: number | null;
	lastError: string | null;
	lastDirection: ConfigSyncDirection | null;
	/** Last known remote ETag for conditional PUT (null if unknown / unsupported). */
	lastRemoteEtag: string | null;
	/**
	 * When set, Options may offer a recovery action (e.g. force-push over a
	 * remote envelope that failed AppConfig validation). Cleared on success
	 * and on non-recovery errors.
	 */
	recovery: ConfigSyncRecovery | null;
};

const ConfigSyncMetaCodec = z.object({
	lastLocalWriteAt: z.number(),
	lastRemoteUpdatedAt: z.number(),
	lastSyncAt: z.number().nullable(),
	lastError: z.string().nullable(),
	lastDirection: z.enum(['push', 'pull', 'none']).nullable(),
	// Optional in stored blobs for forward-compat with meta written before etag support.
	lastRemoteEtag: z.string().nullable(),
	// Optional for meta written before recovery UX.
	recovery: z.literal('forcePushInvalidRemote').nullable(),
});

export const defaultConfigSyncMeta = (): ConfigSyncMeta => ({
	lastLocalWriteAt: 0,
	lastRemoteUpdatedAt: 0,
	lastSyncAt: null,
	lastError: null,
	lastDirection: null,
	lastRemoteEtag: null,
	recovery: null,
});

export const getConfigSyncMeta = async (): Promise<ConfigSyncMeta> => {
	const { [CONFIG_SYNC_META_KEY]: raw } =
		await browser.storage.local.get(CONFIG_SYNC_META_KEY);

	if (raw === undefined) {
		return defaultConfigSyncMeta();
	}

	// Accept legacy meta without lastRemoteEtag by filling the default.
	const withDefaults =
		raw != null && typeof raw === 'object' && !Array.isArray(raw)
			? { ...defaultConfigSyncMeta(), ...(raw as Record<string, unknown>) }
			: raw;

	const decoded = decodeStruct(ConfigSyncMetaCodec, withDefaults);
	if (decoded.errors !== null) {
		return defaultConfigSyncMeta();
	}

	return decoded.data;
};

/**
 * Serialize read-modify-write updates. Concurrent setConfigSyncMeta calls (e.g.
 * etag write then error write, or config + overlapping reconcile) otherwise race
 * under delayed storage mocks and can drop lastError/recovery.
 */
let configSyncMetaWriteChain: Promise<unknown> = Promise.resolve();

export const setConfigSyncMeta = async (
	meta: ConfigSyncMeta | Partial<ConfigSyncMeta>,
): Promise<ConfigSyncMeta> => {
	const run = async (): Promise<ConfigSyncMeta> => {
		const current = await getConfigSyncMeta();
		const next: ConfigSyncMeta = {
			...current,
			...meta,
		};
		await browser.storage.local.set({ [CONFIG_SYNC_META_KEY]: next });
		return next;
	};

	const result = configSyncMetaWriteChain.then(run, run);
	// Keep the chain alive regardless of success/failure so later writers still queue.
	configSyncMetaWriteChain = result.then(
		() => undefined,
		() => undefined,
	);
	return result;
};

export const bumpLocalWriteAt = async (
	at: number = Date.now(),
): Promise<ConfigSyncMeta> => {
	return setConfigSyncMeta({ lastLocalWriteAt: at });
};

/** Wait for queued meta writers (tests: drain before/after storage clear). */
export const flushConfigSyncMetaWrites = async (): Promise<void> => {
	await configSyncMetaWriteChain;
};
