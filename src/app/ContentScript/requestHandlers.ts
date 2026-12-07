import { TabProtocol } from '../../messaging/protocol';
import { createTabRpcRouter, RpcHandlers } from '../../messaging/rpc';

import { PageTranslationContext } from './PageTranslationContext';

export type ContentScriptHandlerContext = {
	pageTranslationContext: PageTranslationContext;
};

export const tabHandlers: RpcHandlers<typeof TabProtocol, ContentScriptHandlerContext> = {
	ping: async () => 'pong' as const,

	translateSelectedText: async (data, { pageTranslationContext }) => {
		const textTranslator = pageTranslationContext.getTextTranslator();
		if (textTranslator !== null) {
			textTranslator.translateSelectedText(data?.text);
		}
	},

	summarizePage: async (_data, { pageTranslationContext }) => {
		const pageSummarizer = pageTranslationContext.getPageSummarizer();
		if (pageSummarizer !== null) {
			pageSummarizer.summarizeCurrentPage();
		}
	},
};

export const registerContentScriptHandlers = (context: ContentScriptHandlerContext) =>
	createTabRpcRouter(context, TabProtocol, tabHandlers);
