import { afterEach, describe, expect, test } from 'vitest';

import { isChromium, isFirefox, isFirefoxMobile, isMobileBrowser } from '../index';

describe('browser helpers', () => {
	const originalUserAgent = navigator.userAgent;

	afterEach(() => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () => originalUserAgent,
		});
	});

	test('detects Android Chromium mobile browser', () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36',
		});

		expect(isMobileBrowser()).toBe(true);
		expect(isChromium()).toBe(true);
		expect(isFirefox()).toBe(false);
		expect(isFirefoxMobile()).toBe(false);
	});

	test('detects Firefox mobile browser', () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (Android 13; Mobile; rv:109.0) Gecko/115.0 Firefox/115.0',
		});

		expect(isMobileBrowser()).toBe(true);
		expect(isFirefox()).toBe(true);
		expect(isFirefoxMobile()).toBe(true);
		expect(isChromium()).toBe(false);
	});

	test('detects desktop Chromium browser', () => {
		Object.defineProperty(navigator, 'userAgent', {
			configurable: true,
			get: () =>
				'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
		});

		expect(isMobileBrowser()).toBe(false);
		expect(isChromium()).toBe(true);
		expect(isFirefox()).toBe(false);
		expect(isFirefoxMobile()).toBe(false);
	});
});
