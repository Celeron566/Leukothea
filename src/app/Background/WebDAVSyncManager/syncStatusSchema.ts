import { z } from 'zod';

/** Shared WebDAV sync status shape returned by status / sync / force-push handlers. */
export const WebDAVSyncStatusSchema = z
	.object({
		lastLocalWriteAt: z.number(),
		lastRemoteUpdatedAt: z.number(),
		lastSyncAt: z.number().nullable(),
		lastError: z.string().nullable(),
		lastDirection: z.enum(['push', 'pull', 'none']).nullable(),
		lastRemoteEtag: z.string().nullable(),
		recovery: z.literal('forcePushInvalidRemote').nullable(),
		enabled: z.boolean(),
		url: z.string(),
		path: z.string(),
	})
	.describe('WebDAVSyncStatus');

export type WebDAVSyncStatus = z.infer<typeof WebDAVSyncStatusSchema>;
