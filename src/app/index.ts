import { createEvent, createStore, Store } from 'effector';
import { Browser, browser } from 'wxt/browser';

import { getDefaultConfig } from '../config';
import { isChromium } from '../lib/browser';
import { getAllTabs } from '../lib/browser/tabs';
import { TextTranslatorStorage } from '../pages/popup/tabs/TextTranslator/TextTranslator.utils/TextTranslatorStorage';
import { clearCache } from '../requests/backend/clearCache';
import { sendAppConfigUpdateEvent } from '../requests/global/appConfigUpdate';
import { AppConfigType } from '../types/runtime';
import { Background } from './Background';
import { requestHandlers } from './Background/requestHandlers';
import { ConfigStorage, ObservableAsyncStorage } from './ConfigStorage/ConfigStorage';
import { SummarizePageContextMenu } from './ContextMenus/SummarizePageContextMenu';
import { TranslateSelectionContextMenu } from './ContextMenus/TranslateSelectionContextMenu';
import { migrateAll } from './migrations/migrationsList';

type OnInstalledData = null | Browser.runtime.InstalledDetails;

/**
 * Manage global states and application context
 */
export class App {
	/**
	 * Run application
	 */
	public static async main() {
		const onInstalled = createEvent<Browser.runtime.InstalledDetails>();
		browser.runtime.onInstalled.addListener(onInstalled);

		const $onInstalledData = createStore<OnInstalledData>(null);
		$onInstalledData.on(onInstalled, (_, onInstalledData) => onInstalledData);

		// Migrate data
		await migrateAll();

		// Resolve defaults at startup so "Your language" matches the browser.
		const config = new ConfigStorage(getDefaultConfig());
		const observableConfig = new ObservableAsyncStorage(config);
		const background = new Background(observableConfig);

		const app = new App({
			config: observableConfig,
			background,
			$onInstalledData,
		});
		await app.start();
	}

	private readonly config: ObservableAsyncStorage<AppConfigType>;
	private readonly background: Background;
	private readonly $onInstalledData: Store<OnInstalledData>;
	constructor({
		config,
		background,
		$onInstalledData,
	}: {
		config: ObservableAsyncStorage<AppConfigType>;
		background: Background;
		$onInstalledData: Store<OnInstalledData>;
	}) {
		this.config = config;
		this.background = background;
		this.$onInstalledData = $onInstalledData;
	}

	private isStarted = false;
	public async start() {
		if (this.isStarted) {
			throw new Error('Application already started');
		}

		this.isStarted = true;

		await this.background.start();

		await this.setupRequestHandlers();
		await this.handleConfigUpdates();

		this.$onInstalledData.watch(this.onInstalled);
	}

	private async setupRequestHandlers() {
		// App is only instantiated in the background script, always register request handlers
		requestHandlers.forEach((factory) => {
			factory({
				config: this.config,
				backgroundContext: this.background,
			});
		});
	}

	private async handleConfigUpdates() {
		const $appConfig = await this.config.getObservableStore();

		// Send update event
		$appConfig.watch((config) => {
			sendAppConfigUpdateEvent(config);
		});

		// Clear cache while disable
		$appConfig
			.map((config) => config.scheduler.useCache)
			.watch((useCache) => {
				if (!useCache) {
					clearCache();
				}
			});

		// Clear TextTranslator state
		const textTranslatorStorage = new TextTranslatorStorage();
		$appConfig
			.map((config) => config.textTranslator.rememberText)
			.watch((rememberText) => {
				if (!rememberText) {
					textTranslatorStorage.forgetText();
				}
			});

		// Configure context menus
		const translateSelectionContextMenu = new TranslateSelectionContextMenu();
		$appConfig
			.map((config) => config.selectTranslator.enabled)
			.watch((isEnabled) => {
				if (isEnabled) {
					translateSelectionContextMenu.enable();
				} else {
					translateSelectionContextMenu.disable();
				}
			});

		const summarizePageContextMenu = new SummarizePageContextMenu();
		$appConfig
			.map((config) => config.summarizePage.enabled)
			.watch((isEnabled) => {
				if (isEnabled) {
					summarizePageContextMenu.enable();
				} else {
					summarizePageContextMenu.disable();
				}
			});
	}

	private readonly onInstalled = async (details: OnInstalledData) => {
		if (details === null) return;

		// Inject content scripts for chrome, so selection translate works just after install
		if (isChromium() && typeof browser.scripting?.executeScript === 'function') {
			try {
				const tabs = await getAllTabs();
				tabs.forEach((tab) => {
					if (tab.status === 'unloaded') return;

					// Ignore special URLs
					if (
						!tab.url ||
						tab.url.startsWith('chrome://') ||
						tab.url.startsWith('https://chrome.google.com')
					)
						return;

					browser.scripting
						.executeScript({
							target: { tabId: tab.id },
							files: ['/content-scripts/content.js'],
						})
						.catch(() => {
							// Soft-fail for tabs that disallow injection (e.g. internal browser tabs on mobile)
						});
				});
			} catch (error) {
				console.warn('[App] failed to inject content script on install', error);
			}
		}
	};
}
