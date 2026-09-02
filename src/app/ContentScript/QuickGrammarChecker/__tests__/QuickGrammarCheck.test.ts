import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createStore } from 'effector';

import { extractCorrectedText } from '../QuickGrammarCheckPopup';
import { QuickGrammarCheckManager } from '../QuickGrammarCheckManager';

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

describe('QuickGrammarCheckManager hotkey handling', () => {
	let manager: QuickGrammarCheckManager;
	const $state = createStore<{ themeMode: 'auto' | 'light' | 'dark' }>({
		themeMode: 'auto',
	});

	beforeEach(() => {
		manager = new QuickGrammarCheckManager($state as any);
		manager.start();
	});

	afterEach(() => {
		manager.stop();
		document.body.innerHTML = '';
	});

	it('triggers and prevents default when Alt+C is pressed inside an input element', () => {
		const input = document.createElement('input');
		input.value = 'hello world';
		input.selectionStart = 0;
		input.selectionEnd = 5;
		document.body.appendChild(input);
		input.focus();

		const event = new KeyboardEvent('keydown', {
			code: 'KeyC',
			altKey: true,
			bubbles: true,
			cancelable: true,
		});

		const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
		const stopPropagationSpy = vi.spyOn(event, 'stopImmediatePropagation');

		input.dispatchEvent(event);

		expect(preventDefaultSpy).toHaveBeenCalled();
		expect(stopPropagationSpy).toHaveBeenCalled();
	});

	it('triggers and prevents default when Alt+C is pressed inside a textarea element without selection', () => {
		const textarea = document.createElement('textarea');
		textarea.value = 'some text';
		document.body.appendChild(textarea);
		textarea.focus();

		const event = new KeyboardEvent('keydown', {
			code: 'KeyC',
			altKey: true,
			bubbles: true,
			cancelable: true,
		});

		const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
		const stopPropagationSpy = vi.spyOn(event, 'stopImmediatePropagation');

		textarea.dispatchEvent(event);

		expect(preventDefaultSpy).toHaveBeenCalled();
		expect(stopPropagationSpy).toHaveBeenCalled();
	});
});
