import { Browser, browser } from 'wxt/browser';

import { getDefaultConfig } from '../config';
import { isChromium } from '../lib/browser';
import { getAllTabs } from '../lib/browser/tabs';
import { selectStore } from '../lib/store/observableStore';
import { sendAppConfigUpdateEvent } from '../messaging/events';
import { BackgroundProtocol } from '../messaging/protocol';
import { createBackgroundRpcRouter } from '../messaging/rpc';
import { TextTranslatorStorage } from '../pages/popup/tabs/TextTranslator/TextTranslator.utils/TextTranslatorStorage';
import { AppConfigType } from '../types/runtime';
import { Background } from './Background';
import { backgroundHandlers, HandlerContext } from './Background/handlers';
import { configHandlers } from './Background/handlers/configHandlers';
import { ConfigStorage, ObservableAsyncStorage } from './ConfigStorage/ConfigStorage';
import { SummarizePageContextMenu } from './ContextMenus/SummarizePageContextMenu';
import { TranslateSelectionContextMenu } from './ContextMenus/TranslateSelectionContextMenu';
import { migrateAll } from './migrations/migrationsList';

/**
 * Manage global states and application context
 */
export class App {
	private static readyPromise: Promise<App> | null = null;
	private static initialized = false;

	public static getReadyApp(): Promise<App> {
		if (App.readyPromise === null) {
			App.readyPromise = App.bootstrap().catch((error) => {
				// Allow recovery on next wake or request if startup fails
				App.readyPromise = null;
				throw error;
			});
		}

		return App.readyPromise;
	}

	/**
	 * Synchronously register all top-level MV3 service worker listeners on startup,
	 * lazily awaiting `getReadyApp()` inside each handler so no events are lost.
	 */
	public static init(): () => void {
		if (App.initialized) {
			return () => undefined;
		}
		App.initialized = true;

		const cleanupRpc = createBackgroundRpcRouter(
			() => App.getReadyApp().then((app) => app.getHandlerContext()),
			BackgroundProtocol,
			backgroundHandlers,
		);

		const onInstalled = (details: Browser.runtime.InstalledDetails) => {
			void App.getReadyApp()
				.then((app) => app.handleInstalled(details))
				.catch((error) => {
					console.error('[App] handleInstalled failed', error);
				});
		};
		browser.runtime.onInstalled.addListener(onInstalled);

		const onContextMenuClick = (
			info: Browser.contextMenus.OnClickData,
			tab?: Browser.tabs.Tab,
		) => {
			void App.getReadyApp()
				.then((app) => app.handleContextMenuClick(info, tab))
				.catch((error) => {
					console.error('[App] handleContextMenuClick failed', error);
				});
		};
		browser.contextMenus?.onClicked?.addListener(onContextMenuClick);

		const onAlarm = (alarm: Browser.alarms.Alarm) => {
			void App.getReadyApp()
				.then((app) => app.handleAlarm(alarm))
				.catch((error) => {
					console.error('[App] handleAlarm failed', error);
				});
		};
		browser.alarms?.onAlarm?.addListener(onAlarm);

		// Kick off initialization immediately in the background
		void App.getReadyApp().catch((error) => {
			console.error('[App] bootstrap failed', error);
		});

		return () => {
			cleanupRpc();
			browser.runtime.onInstalled.removeListener(onInstalled);
			browser.contextMenus?.onClicked?.removeListener(onContextMenuClick);
			browser.alarms?.onAlarm?.removeListener(onAlarm);
			App.initialized = false;
			App.readyPromise = null;
		};
	}

	private static async bootstrap(): Promise<App> {
		// Migrate data
		await migrateAll();

		// Resolve defaults at startup so "Your language" matches the browser.
		const config = new ConfigStorage(getDefaultConfig());
		const observableConfig = new ObservableAsyncStorage(config);
		const background = new Background(observableConfig, {
			registerAlarmListener: false,
		});

		const app = new App({
			config: observableConfig,
			background,
		});
		await app.start();
		return app;
	}

	private readonly config: ObservableAsyncStorage<AppConfigType>;
	private readonly background: Background;
	private readonly translateSelectionContextMenu = new TranslateSelectionContextMenu({
		attachListener: false,
	});
	private readonly summarizePageContextMenu = new SummarizePageContextMenu({
		attachListener: false,
	});

	constructor({
		config,
		background,
	}: {
		config: ObservableAsyncStorage<AppConfigType>;
		background: Background;
	}) {
		this.config = config;
		this.background = background;
	}

	public getHandlerContext(): HandlerContext {
		return {
			config: this.config,
			backgroundContext: this.background,
		};
	}

	private isStarted = false;
	public async start() {
		if (this.isStarted) {
			throw new Error('Application already started');
		}

		this.isStarted = true;

		await this.background.start();
		await this.handleConfigUpdates();
	}

	public handleContextMenuClick = (
		info: Browser.contextMenus.OnClickData,
		tab?: Browser.tabs.Tab,
	) => {
		this.translateSelectionContextMenu.handleClick(info, tab);
		this.summarizePageContextMenu.handleClick(info, tab);
	};

	public handleAlarm = (alarm: Browser.alarms.Alarm) => {
		this.background.getWebDAVSyncManager().handleAlarm(alarm);
	};

	private async handleConfigUpdates() {
		const $appConfig = await this.config.getObservableStore();

		// Send update event
		$appConfig.watch((config) => {
			sendAppConfigUpdateEvent(config);
		});

		// Clear cache while disable
		selectStore($appConfig, (config) => config.scheduler.useCache).watch(
			(useCache) => {
				if (!useCache) {
					void Promise.resolve(
						configHandlers.clearCache(
							undefined,
							this.getHandlerContext(),
							{},
						),
					).catch((error: unknown) => {
						console.error('[App] failed to clear cache', error);
					});
				}
			},
		);

		// Clear TextTranslator state
		const textTranslatorStorage = new TextTranslatorStorage();
		selectStore($appConfig, (config) => config.textTranslator.rememberText).watch(
			(rememberText) => {
				if (!rememberText) {
					void textTranslatorStorage.forgetText();
				}
			},
		);

		// Configure context menus
		selectStore($appConfig, (config) => config.selectTranslator.enabled).watch(
			(isEnabled) => {
				if (isEnabled) {
					this.translateSelectionContextMenu.enable();
				} else {
					this.translateSelectionContextMenu.disable();
				}
			},
		);

		selectStore($appConfig, (config) => config.summarizePage.enabled).watch(
			(isEnabled) => {
				if (isEnabled) {
					this.summarizePageContextMenu.enable();
				} else {
					this.summarizePageContextMenu.disable();
				}
			},
		);
	}

	public readonly handleInstalled = async (
		details: Browser.runtime.InstalledDetails | null,
	) => {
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
