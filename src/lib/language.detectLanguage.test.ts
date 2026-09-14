import { afterEach, describe, expect, test, vi } from 'vitest';
import browser from 'webextension-polyfill';

import { detectLanguage } from './language';

describe('detectLanguage', () => {
	const originalUserAgent = navigator.userAgent;

	afterEach(() => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () => originalUserAgent,
		});
		vi.restoreAllMocks();
	});

	test('returns null for mobile Firefox due to known bug', async () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Android 13; Mobile; rv:109.0) Gecko/115.0 Firefox/115.0',
		});

		const result = await detectLanguage('Bonjour le monde');
		expect(result).toBeNull();
	});

	test('detects language on Chromium Android', async () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36',
		});

		(browser.i18n as any).detectLanguage = vi.fn().mockResolvedValue({
			isReliable: true,
			languages: [
				{ language: 'en', percentage: 20 },
				{ language: 'fr', percentage: 80 },
			],
		});

		const result = await detectLanguage('Bonjour le monde');
		expect(result).toBe('fr');
	});

	test('returns null when reliableOnly is true but result is unreliable', async () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36',
		});

		(browser.i18n as any).detectLanguage = vi.fn().mockResolvedValue({
			isReliable: false,
			languages: [{ language: 'es', percentage: 100 }],
		});

		const result = await detectLanguage('hola', true);
		expect(result).toBeNull();
	});

	test('gracefully handles detectLanguage errors or missing API', async () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36',
		});

		(browser.i18n as any).detectLanguage = vi
			.fn()
			.mockRejectedValue(new Error('Internal error'));

		const result = await detectLanguage('test');
		expect(result).toBeNull();
	});
});
