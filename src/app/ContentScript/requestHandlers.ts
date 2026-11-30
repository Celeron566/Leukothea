import { pingFactory } from '../../requests/contentscript/ping';
import { summarizePageFactory } from '../../requests/contentscript/summarizePage';
import { translateSelectedTextFactory } from '../../requests/contentscript/translateSelectedText';

export const requestHandlers = [
	pingFactory,
	translateSelectedTextFactory,
	summarizePageFactory,
];
