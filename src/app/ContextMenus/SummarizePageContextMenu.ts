import { Browser, browser } from 'wxt/browser';

import { isValidBrowserTabId } from '../../lib/browser/tabs';
import { getMessage } from '../../lib/language';
import { summarizePage } from '../../requests/contentscript/summarizePage';

export class SummarizePageContextMenu {
	private readonly menuId = 'summarizePage';
	private isEnabled = false;

	public enable() {
		if (this.isEnabled) return;

		const contextMenus = browser.contextMenus as any;
		if (typeof contextMenus?.create !== 'function') return;

		this.isEnabled = true;

		try {
			contextMenus.onClicked?.addListener?.(this.onClicked);
			contextMenus.create({
				id: this.menuId,
				contexts: ['page', 'frame'],
				documentUrlPatterns: ['http://*/*', 'https://*/*'],
				title: getMessage('contextMenu_summarizePage'),
			});
		} catch (error) {
			this.isEnabled = false;
			console.warn(
				'[SummarizePageContextMenu] failed to enable context menu',
				error,
			);
		}
	}

	public disable() {
		if (!this.isEnabled) return;
		this.isEnabled = false;

		const contextMenus = browser.contextMenus as any;
		try {
			contextMenus?.onClicked?.removeListener?.(this.onClicked);
			contextMenus?.remove?.(this.menuId);
		} catch (error) {
			console.warn(
				'[SummarizePageContextMenu] failed to disable context menu',
				error,
			);
		}
	}

	private readonly onClicked = (
		info: Browser.contextMenus.OnClickData,
		tab: Browser.tabs.Tab | undefined,
	) => {
		if (info.menuItemId !== this.menuId || !tab || !isValidBrowserTabId(tab.id))
			return;

		Promise.resolve(summarizePage(tab.id)).catch((error) => {
			console.warn('[SummarizePageContextMenu] failed to summarize page', error);
		});
	};
}
