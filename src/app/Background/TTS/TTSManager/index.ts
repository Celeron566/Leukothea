import { GoogleTTS, LingvaTTS, TTSProvider } from 'anylang/tts';

import { DEFAULT_TTS } from '../../../../config';

export type EmbeddedSpeaker = {
	name: string;
	constructor: TTSProvider;
};

export const embeddedSpeakers: Record<string, EmbeddedSpeaker> = {
	google: {
		name: 'Google TTS',
		constructor: GoogleTTS,
	},
	lingva: {
		name: 'Lingva',
		constructor: LingvaTTS,
	},
};

/**
 * Controller that manages built-in text-to-speech providers
 */
export class TTSManager {
	public async getSpeaker(id: string) {
		if (id in embeddedSpeakers) {
			return embeddedSpeakers[id].constructor;
		}

		// Graceful fallback for users upgrading from removed custom JS TTS modules
		return embeddedSpeakers[DEFAULT_TTS].constructor;
	}

	public async getSpeakers() {
		return Object.fromEntries(
			Object.entries(embeddedSpeakers).map(([id, { name }]) => [id, name]),
		);
	}
}
