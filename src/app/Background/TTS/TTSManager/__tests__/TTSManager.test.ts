import { GoogleTTS, LingvaTTS } from 'anylang/tts';

import { TTSManager } from '..';

describe('TTSManager built-in speakers', () => {
	test('lists built-in speakers', async () => {
		const ttsManager = new TTSManager();
		const speakers = await ttsManager.getSpeakers();

		expect(speakers).toEqual({
			google: 'Google TTS',
			lingva: 'Lingva',
		});
	});

	test('returns built-in speaker constructors', async () => {
		const ttsManager = new TTSManager();

		expect(await ttsManager.getSpeaker('google')).toBe(GoogleTTS);
		expect(await ttsManager.getSpeaker('lingva')).toBe(LingvaTTS);
	});

	test('falls back to default speaker for legacy custom or unknown speaker ids', async () => {
		const ttsManager = new TTSManager();

		expect(await ttsManager.getSpeaker('#custom:1')).toBe(GoogleTTS);
		expect(await ttsManager.getSpeaker('unknown-speaker')).toBe(GoogleTTS);
	});
});
