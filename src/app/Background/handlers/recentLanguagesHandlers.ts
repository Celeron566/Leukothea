import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { getLanguages, pushLanguage } from '../RecentLanguages';
import { HandlerContext } from './types';

type RecentLanguagesHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	'getRecentUsedLanguages' | 'addRecentUsedLanguage'
>;

export const recentLanguagesHandlers: RecentLanguagesHandlers = {
	getRecentUsedLanguages: async () => getLanguages(),
	addRecentUsedLanguage: async (language) => {
		await pushLanguage(language);
	},
};
