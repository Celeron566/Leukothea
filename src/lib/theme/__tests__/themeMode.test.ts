import { afterEach, describe, expect, test } from 'vitest';

import {
	applyRootTheme,
	isThemeMode,
	resolveIsLightTheme,
	resolveTheme,
} from '../themeMode';

describe('themeMode helpers', () => {
	afterEach(() => {
		document.documentElement.classList.remove('dark');
		delete document.documentElement.dataset.theme;
	});

	test('isThemeMode accepts only light/dark/auto', () => {
		expect(isThemeMode('light')).toBe(true);
		expect(isThemeMode('dark')).toBe(true);
		expect(isThemeMode('auto')).toBe(true);
		expect(isThemeMode('system')).toBe(false);
		expect(isThemeMode(null)).toBe(false);
	});

	test('resolveIsLightTheme respects fixed modes', () => {
		expect(resolveIsLightTheme('light')).toBe(true);
		expect(resolveIsLightTheme('dark')).toBe(false);
	});

	test('resolveIsLightTheme auto uses system preference when provided', () => {
		expect(resolveIsLightTheme('auto', true)).toBe(true);
		expect(resolveIsLightTheme('auto', false)).toBe(false);
	});

	test('resolveTheme and applyRootTheme update classes and data-theme', () => {
		expect(resolveTheme('light')).toBe('light');
		expect(resolveTheme('dark')).toBe('dark');
		expect(resolveTheme('auto', false)).toBe('dark');
		expect(resolveTheme('auto', true)).toBe('light');

		const root = document.createElement('div');
		expect(applyRootTheme('dark', { root })).toBe('dark');
		expect(root.classList.contains('dark')).toBe(true);
		expect(root.dataset.theme).toBe('dark');

		expect(applyRootTheme('light', { root })).toBe('light');
		expect(root.classList.contains('dark')).toBe(false);
		expect(root.dataset.theme).toBe('light');
	});
});
