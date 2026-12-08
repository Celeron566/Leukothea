import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { ITranslation } from '../../../types/translation/Translation';

import { TranslationCard } from './TranslationCard';

const translationWithMarkdown: ITranslation = {
	from: 'en',
	to: 'es',
	originalText: 'keep **raw** and *plain*\n* not a list visually',
	translatedText: 'This is **bold** and *italic*\n* first item\n- second item',
};

describe('TranslationCard translated-text markdown', () => {
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(() => {
		act(() => {
			root.unmount();
		});
		container.remove();
	});

	test('renders simple markdown on translated text and leaves original plain', () => {
		act(() => {
			root.render(
				<TranslationCard
					translation={translationWithMarkdown}
					onPressTTS={() => undefined}
				/>,
			);
		});

		const panes = container.querySelectorAll('.TranslationCard-Text');
		expect(panes).toHaveLength(2);

		const originalPane = panes[0];
		const translatedPane = panes[1];

		expect(originalPane.querySelector('.SimpleMarkdown')).toBeNull();
		expect(originalPane.querySelector('strong')).toBeNull();
		expect(originalPane.querySelector('em')).toBeNull();
		expect(originalPane.querySelector('ul')).toBeNull();
		expect(originalPane.textContent).toContain('**raw**');
		expect(originalPane.textContent).toContain('*plain*');
		expect(originalPane.textContent).toContain('* not a list visually');

		expect(translatedPane.querySelector('.SimpleMarkdown')).not.toBeNull();

		const bold = translatedPane.querySelector('strong');
		expect(bold).not.toBeNull();
		expect(bold?.textContent).toBe('bold');
		expect(translatedPane.textContent).not.toContain('**bold**');

		const italic = translatedPane.querySelector('em');
		expect(italic).not.toBeNull();
		expect(italic?.textContent).toBe('italic');
		expect(translatedPane.textContent).not.toContain('*italic*');

		const items = translatedPane.querySelectorAll('ul > li');
		expect(items).toHaveLength(2);
		expect(items[0].textContent).toBe('first item');
		expect(items[1].textContent).toBe('second item');
		expect(translatedPane.textContent).not.toMatch(/^\s*\*\s+first item/m);
		expect(translatedPane.textContent).not.toContain('* first item');
		expect(translatedPane.textContent).not.toContain('- second item');
	});
});
