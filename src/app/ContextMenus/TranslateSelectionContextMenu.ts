import browser, { Menus, Tabs } from 'webextension-polyfill';

import { isFirefox, isMobileBrowser } from '../../lib/browser';
import { isValidBrowserTabId } from '../../lib/browser/tabs';
import { getMessage } from '../../lib/language';
import { translateSelectedText } from '../../requests/contentscript/translateSelectedText';

export class TranslateSelectionContextMenu {
	private readonly menuId = 'translateText';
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
				contexts: ['selection'],
				title: getMessage('contextMenu_translateSelectedText'),
				...(isFirefox() && !isMobileBrowser() ? { viewTypes: ['tab'] } : {}),
			});
		} catch (error) {
			this.isEnabled = false;
			console.warn(
				'[TranslateSelectionContextMenu] failed to enable context menu',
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
				'[TranslateSelectionContextMenu] failed to disable context menu',
				error,
			);
		}
	}

	private readonly onClicked = (info: Menus.OnClickData, tab: Tabs.Tab | undefined) => {
		if (info.menuItemId !== this.menuId || !tab || !isValidBrowserTabId(tab.id))
			return;

		translateSelectedText(tab.id, { text: info.selectionText });
	};
}
