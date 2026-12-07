import { embeddedTranslators, TranslatorsMap } from '../../../app/Background';

/**
 * Return map with available built-in translators
 */
export const getTranslatorsClasses = async (): Promise<TranslatorsMap> => ({
	...embeddedTranslators,
});
