import { type } from '../../lib/types';

import { buildTabRequest } from '../utils/requestBuilder';

export const [summarizePageFactory, summarizePage] = buildTabRequest('summarizePage', {
	requestValidator: type.undefined,
	factoryHandler:
		({ pageTranslationContext }) =>
		async () => {
			const pageSummarizer = pageTranslationContext.getPageSummarizer();
			if (pageSummarizer !== null) {
				pageSummarizer.summarizeCurrentPage();
			}
		},
});
