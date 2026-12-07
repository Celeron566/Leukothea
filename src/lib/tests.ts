import { IDBFactory } from 'fake-indexeddb';
import { browser } from 'wxt/browser';

export const wipeIDB = () => {
	// For test purposes
	// eslint-disable-next-line no-global-assign
	indexedDB = new IDBFactory();
};

export const clearAllMocks = async () => {
	wipeIDB();
	localStorage.clear();
	await browser.storage.local.clear();
};
