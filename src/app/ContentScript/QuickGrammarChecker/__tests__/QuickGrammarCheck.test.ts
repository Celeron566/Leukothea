import { describe, it, expect } from 'vitest';

import { extractCorrectedText } from '../QuickGrammarCheckPopup';

describe('extractCorrectedText', () => {
	it('extracts corrected text when format is standard with corrections section', () => {
		const md = `**Corrected text:**
This is the corrected sentence.

**Corrections:**
- Fixed spelling of sentence.`;

		expect(extractCorrectedText(md)).toBe('This is the corrected sentence.');
	});

	it('extracts corrected text when format is multiline', () => {
		const md = `**Corrected text:**
Paragraph 1 is here.

Paragraph 2 is here.

**Corrections:**
- Improved phrasing.`;

		expect(extractCorrectedText(md)).toBe(
			'Paragraph 1 is here.\n\nParagraph 2 is here.',
		);
	});

	it('extracts corrected text when no corrections section follows', () => {
		const md = `**Corrected text:**
Only corrected text here.`;

		expect(extractCorrectedText(md)).toBe('Only corrected text here.');
	});

	it('returns original trimmed text if header does not match', () => {
		const md = `Just a plain response without standard header.`;
		expect(extractCorrectedText(md)).toBe(
			'Just a plain response without standard header.',
		);
	});
});
