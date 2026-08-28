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

	it('replaces LaTeX arrows in corrected text and plain response', () => {
		const md = `**Corrected text:**
Change this $\\rightarrow$ that.

**Corrections:**
- Used $\\to$ for transition.`;

		expect(extractCorrectedText(md)).toBe('Change this → that.');
	});
});
