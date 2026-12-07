import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { addEntry, deleteEntry, flush, getEntries } from '../History/data';
import { HandlerContext } from './types';

type HistoryHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	| 'addTranslationHistoryEntry'
	| 'getTranslationHistoryEntries'
	| 'deleteTranslationHistoryEntry'
	| 'clearTranslationHistory'
>;

export const historyHandlers: HistoryHandlers = {
	addTranslationHistoryEntry: async (data, { config }) => {
		const { history } = await config.get();
		if (!history.enabled) return null;

		return addEntry({ ...data, timestamp: Date.now() });
	},

	getTranslationHistoryEntries: async (options = {}) => getEntries(options),

	deleteTranslationHistoryEntry: async (id) => deleteEntry(id),

	clearTranslationHistory: async () => flush(),
};
