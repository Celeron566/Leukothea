import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { HandlerContext } from './types';

type SyncHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	| 'testWebDAVConnection'
	| 'syncWebDAVNow'
	| 'forcePushWebDAVRemote'
	| 'getWebDAVSyncStatus'
>;

export const syncHandlers: SyncHandlers = {
	testWebDAVConnection: async (credentials, { backgroundContext }) =>
		backgroundContext.getWebDAVSyncManager().testConnection(credentials),

	syncWebDAVNow: async (credentials, { backgroundContext }) =>
		backgroundContext.getWebDAVSyncManager().syncNow(credentials),

	forcePushWebDAVRemote: async (credentials, { backgroundContext }) =>
		backgroundContext.getWebDAVSyncManager().forcePushRemote(credentials),

	getWebDAVSyncStatus: async (_data, { backgroundContext }) =>
		backgroundContext.getWebDAVSyncManager().getStatus(),
};
