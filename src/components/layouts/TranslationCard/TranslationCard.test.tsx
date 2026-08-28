import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ITranslation } from '../../../types/translation/Translation';

import { TranslationCard } from './TranslationCard';

vi.mock('../../primitives/Icon/Icon.bundle/desktop', () => ({
	Icon: () => <span data-icon="" />,
}));

const translationWithMarkdown: ITranslation = {
	from: 'en',
	to: 'es',
	originalText: 'keep **raw** and *plain*\n* not a list visually',
	translatedText: 'This is **bold** and *italic*\n* first item\n- second item',
};

describe('TranslationCard translated-text markdown', () => {
	let container: HTMLDivElement;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
	});

	afterEach(() => {
		unmountComponentAtNode(container);
		container.remove();
	});

	test('renders simple markdown on translated text and leaves original plain', () => {
		act(() => {
			render(
				<TranslationCard
					translation={translationWithMarkdown}
					onPressTTS={() => undefined}
				/>,
				container,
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
