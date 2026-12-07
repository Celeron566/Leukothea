import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { configHandlers } from './configHandlers';
import { dictionaryHandlers } from './dictionaryHandlers';
import { historyHandlers } from './historyHandlers';
import { recentLanguagesHandlers } from './recentLanguagesHandlers';
import { syncHandlers } from './syncHandlers';
import { translationHandlers } from './translationHandlers';
import { ttsHandlers } from './ttsHandlers';
import type { HandlerContext } from './types';

export type { HandlerContext };

export const backgroundHandlers: RpcHandlers<typeof BackgroundProtocol, HandlerContext> =
	{
		...configHandlers,
		...translationHandlers,
		...ttsHandlers,
		...dictionaryHandlers,
		...historyHandlers,
		...recentLanguagesHandlers,
		...syncHandlers,
	};
