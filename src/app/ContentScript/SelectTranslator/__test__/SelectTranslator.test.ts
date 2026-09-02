import { describe, it, expect, vi } from 'vitest';

import { SelectTranslatorController } from '../SelectTranslatorController';
import { SelectTranslatorManager } from '../SelectTranslatorManager';

describe('SelectTranslatorController', () => {
	it('passes fallbackText to SelectTranslator.translateSelectedText when running', () => {
		const mockTranslateSelectedText = vi.fn();
		const mockSelectTranslator = {
			isRun: () => true,
			translateSelectedText: mockTranslateSelectedText,
		};
		const mockManager = {
			getSelectTranslator: () => mockSelectTranslator,
		} as unknown as SelectTranslatorManager;

		const controller = new SelectTranslatorController(mockManager);
		controller.translateSelectedText('fallback text sample');

		expect(mockTranslateSelectedText).toHaveBeenCalledWith('fallback text sample');
	});

	it('does not invoke translateSelectedText if not running or translator is null', () => {
		const mockTranslateSelectedText = vi.fn();
		const mockSelectTranslator = {
			isRun: () => false,
			translateSelectedText: mockTranslateSelectedText,
		};
		const mockManager = {
			getSelectTranslator: () => mockSelectTranslator,
		} as unknown as SelectTranslatorManager;

		const controller = new SelectTranslatorController(mockManager);
		controller.translateSelectedText('sample');
		expect(mockTranslateSelectedText).not.toHaveBeenCalled();

		const nullManager = {
			getSelectTranslator: () => null,
		} as unknown as SelectTranslatorManager;
		const controller2 = new SelectTranslatorController(nullManager);
		controller2.translateSelectedText('sample');
		expect(mockTranslateSelectedText).not.toHaveBeenCalled();
	});
});
