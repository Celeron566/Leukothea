import { z } from 'zod';

/**
 * Object contains translation data
 */
export const TranslationSchema = z
	.object({
		from: z.string(),
		to: z.string(),
		originalText: z.string(),
		translatedText: z.string(),
	})
	.describe('Translation');

export const TranslationType = TranslationSchema;

export type ITranslation = z.infer<typeof TranslationSchema>;
