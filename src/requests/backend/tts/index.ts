import { getSpeakersFactory } from './getSpeakers';
import { getTTSFactory } from './getTTS';
import { getTTSLanguagesFactory } from './getTTSLanguages';

export const ttsRequestHandlers = [
	getTTSFactory,
	getTTSLanguagesFactory,
	getSpeakersFactory,
];
