import { splitLongText } from 'anylang/utils/text';

import { blobToBase64 } from '../../../lib/blob';
import { detectLanguage } from '../../../lib/language';
import { BackgroundProtocol } from '../../../messaging/protocol';
import { RpcHandlers } from '../../../messaging/rpc';

import { HandlerContext } from './types';

type TTSHandlers = Pick<
	RpcHandlers<typeof BackgroundProtocol, HandlerContext>,
	'tts.getSpeakers' | 'tts.getTTS' | 'tts.getTTSLanguages'
>;

export const ttsHandlers: TTSHandlers = {
	'tts.getSpeakers': async (_data, { backgroundContext }) => {
		const ttsManager = backgroundContext.getTTSManager();
		return ttsManager.getSpeakers();
	},

	'tts.getTTS': async ({ text, lang }, { backgroundContext }) => {
		let resolvedLang = lang;
		if (resolvedLang === 'auto') {
			resolvedLang = (await detectLanguage(text, true)) || 'en';
		}

		const ttsController = await backgroundContext.getTTSController();
		const tts = await ttsController.getSpeaker();
		return Promise.all(
			splitLongText(text).map((chunk) =>
				tts.instance
					.getAudioBuffer(chunk, resolvedLang)
					.then((audio) =>
						blobToBase64(new Blob([audio.buffer], { type: audio.type })),
					),
			),
		);
	},

	'tts.getTTSLanguages': async (_data, { backgroundContext }) => {
		const ttsController = await backgroundContext.getTTSController();
		const tts = await ttsController.getSpeaker();
		return tts.constructor.getSupportedLanguages();
	},
};
