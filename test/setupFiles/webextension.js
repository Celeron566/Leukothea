import { Blob } from 'blob-polyfill';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { addRandomDelaysForMethods } from './utils';

globalThis.Blob = Blob;

const extBasePath = 'chrome-extension://8b413e68-1e0d-4cad-b98e-1eb000799783/';

fakeBrowser.runtime.id = 'test-extension-id';
fakeBrowser.runtime.getURL = (path) =>
	String(new URL(String(path).replace(/^\/+/, ''), extBasePath));
fakeBrowser.i18n.getMessage = () => '';
fakeBrowser.i18n.getUILanguage = () => 'en';

// Add random delays for async operations to surface race conditions in tests
fakeBrowser.storage.local = addRandomDelaysForMethods(fakeBrowser.storage.local, [
	'get',
	'set',
]);

globalThis.chrome = fakeBrowser;
globalThis.browser = fakeBrowser;

globalThis.location = new URL('/background.js', extBasePath);
globalThis.navigator = {
	userAgent: 'node.js',
};
