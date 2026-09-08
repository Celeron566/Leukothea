import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { QuickInputPopup } from '../QuickInputPopup';

vi.mock('../../../../requests/backend/getConfig', () => ({
	getConfig: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../../../requests/backend/translators/getAvailableTranslators', () => ({
	getAvailableTranslators: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../../../requests/backend/translate', () => ({
	translate: vi.fn().mockResolvedValue(''),
}));

describe('QuickInputPopup outside click handling', () => {
	let container: HTMLDivElement;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
	});

	afterEach(() => {
		unmountComponentAtNode(container);
		container.remove();
	});

	it('closes on overlay click only when mousedown also originated on the overlay', async () => {
		const closeHandler = vi.fn();
		await act(async () => {
			render(
				React.createElement(QuickInputPopup, {
					from: 'en',
					to: 'de',
					themeMode: 'auto',
					closeHandler,
				}),
				container,
			);
			await Promise.resolve();
		});

		const overlay = container.querySelector(
			'.QuickInputPopup-Overlay',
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
