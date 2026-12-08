import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { createObservableStore } from '../../../../lib/store/observableStore';

import { extractCorrectedText, QuickGrammarCheckPopup } from '../QuickGrammarCheckPopup';
import { QuickGrammarCheckManager } from '../QuickGrammarCheckManager';

vi.mock('../../../../messaging/client', async (importOriginal) => {
	const actual = await importOriginal<typeof import('../../../../messaging/client')>();
	return {
		...actual,
		getConfig: vi.fn().mockResolvedValue({}),
		getAvailableTranslators: vi.fn().mockResolvedValue({}),
		checkGrammar: vi.fn().mockResolvedValue(''),
	};
});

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
	const $state = createObservableStore<{ themeMode: 'auto' | 'light' | 'dark' }>({
		themeMode: 'auto',
	});

	beforeEach(() => {
		manager = new QuickGrammarCheckManager($state);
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

describe('QuickGrammarCheckPopup cursor positioning', () => {
	let container: HTMLDivElement;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
	});

	afterEach(() => {
		unmountComponentAtNode(container);
		container.remove();
	});

	it('places the cursor at the end of the initial text on mount', async () => {
		const initialText = 'Hello world, this is a test.';
		await act(async () => {
			render(
				React.createElement(QuickGrammarCheckPopup, {
					initialText,
					themeMode: 'auto',
					closeHandler: () => undefined,
				}),
				container,
			);
			await Promise.resolve();
		});

		const textarea = container.querySelector(
			'textarea',
		) as HTMLTextAreaElement | null;
		expect(textarea).not.toBeNull();
		expect(textarea?.value).toBe(initialText);
		expect(textarea?.selectionStart).toBe(initialText.length);
		expect(textarea?.selectionEnd).toBe(initialText.length);
	});

	it('closes on overlay click only when mousedown also originated on the overlay', async () => {
		const closeHandler = vi.fn();
		await act(async () => {
			render(
				React.createElement(QuickGrammarCheckPopup, {
					initialText: 'some text',
					themeMode: 'auto',
					closeHandler,
				}),
				container,
			);
			await Promise.resolve();
		});

		const overlay = container.querySelector(
			'.QuickGrammarCheckPopup-Overlay',
		) as HTMLDivElement | null;
		const textarea = container.querySelector(
			'textarea',
		) as HTMLTextAreaElement | null;
		expect(overlay).not.toBeNull();
		expect(textarea).not.toBeNull();

		// Case 1: Selecting text inside the card and releasing over overlay
		// should NOT dismiss the popup
		act(() => {
			textarea?.dispatchEvent(
				new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
			);
			overlay?.dispatchEvent(
				new MouseEvent('click', { bubbles: true, cancelable: true }),
			);
		});
		expect(closeHandler).not.toHaveBeenCalled();

		// Case 2: Direct click on overlay (mousedown on overlay + click on overlay)
		// should dismiss the popup
		act(() => {
			overlay?.dispatchEvent(
				new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
			);
			overlay?.dispatchEvent(
				new MouseEvent('click', { bubbles: true, cancelable: true }),
			);
		});
		expect(closeHandler).toHaveBeenCalledTimes(1);
	});
});
