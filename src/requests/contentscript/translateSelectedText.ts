import { type } from '../../lib/types';

import { buildTabRequest } from '../utils/requestBuilder';

export const [translateSelectedTextFactory, translateSelectedText] = buildTabRequest(
	'translateSelectedText',
	{
		requestValidator: type.union([
			type.type({
				text: type.union([type.string, type.undefined]),
			}),
			type.undefined,
		]),
		factoryHandler:
			({ pageTranslationContext }) =>
			async (data) => {
				const textTranslator = pageTranslationContext.getTextTranslator();
				if (textTranslator !== null) {
					textTranslator.translateSelectedText(data?.text);
				}
			},
	},
);
