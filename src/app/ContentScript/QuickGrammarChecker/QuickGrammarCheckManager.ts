import React from 'react';

import { ShadowDOMContainerManager } from '../../../lib/ShadowDOMContainerManager';
import { ReadonlyObservableStore } from '../../../lib/store/observableStore';
import { AppConfigType } from '../../../types/runtime';

import { QuickGrammarCheckPopup } from './QuickGrammarCheckPopup';

export class QuickGrammarCheckManager {
	private readonly $state: ReadonlyObservableStore<{
		themeMode: AppConfigType['themeMode'];
	}>;

	private readonly shadowRoot: ShadowDOMContainerManager;
	private config: {
		themeMode: AppConfigType['themeMode'];
	} | null = null;
	private isOpen = false;
	private initialText = '';

	constructor(
		$state: ReadonlyObservableStore<{
			themeMode: AppConfigType['themeMode'];
		}>,
	) {
		this.$state = $state;
		this.shadowRoot = new ShadowDOMContainerManager({
			styles: ['content-scripts/content.css'],
		});
	}

	public start() {
		this.shadowRoot.createRootNode();
		// Warm contentscript.css inside the closed shadow so first Alt+C
		// does not paint an unstyled flash.
		this.shadowRoot.preloadStyles();

		this.$state.watch((state) => {
			this.config = state;
			if (this.isOpen) this.render();
		});

		document.addEventListener('keydown', this.onKeyDown, true);
		this.shadowRoot.getRootNode()?.addEventListener('keydown', this.onShadowKeyDown);
	}

	public stop() {
		document.removeEventListener('keydown', this.onKeyDown, true);
		this.shadowRoot
			.getRootNode()
			?.removeEventListener('keydown', this.onShadowKeyDown);
		this.hide();
		this.shadowRoot.unmountComponent();
		this.shadowRoot.removeRootNode();
	}

	private isTriggerHotkey(evt: KeyboardEvent) {
		// Alt+C without Ctrl/Shift/Meta. Use code for physical key, not locale-dependent key.
		return (
			evt.code === 'KeyC' &&
			evt.altKey &&
			!evt.ctrlKey &&
			!evt.shiftKey &&
			!evt.metaKey &&
			!evt.repeat
		);
	}

	private readonly onShadowKeyDown = (evt: KeyboardEvent) => {
		if (evt.key === 'Escape' || evt.key === 'Esc') {
			evt.preventDefault();
			evt.stopImmediatePropagation();
			if (this.isOpen) this.hide();
			return;
		}
		if (this.isOpen && this.isTriggerHotkey(evt)) {
			evt.preventDefault();
			evt.stopImmediatePropagation();
			return;
		}
		evt.stopImmediatePropagation();
	};

	private readonly onKeyDown = (evt: KeyboardEvent) => {
		if (!this.isTriggerHotkey(evt)) return;

		if (this.isOpen) return;

		let selectedText = '';
		const target = evt.target as HTMLElement | null;
		const active = document.activeElement as HTMLElement | null;
		const inputElm =
			target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
				? target
				: active instanceof HTMLInputElement ||
					  active instanceof HTMLTextAreaElement
					? active
					: null;

		if (
			inputElm !== null &&
			inputElm.selectionStart !== null &&
			inputElm.selectionEnd !== null
		) {
			selectedText = inputElm.value
				.slice(inputElm.selectionStart, inputElm.selectionEnd)
				.trim();
		}

		if (!selectedText) {
			selectedText = window.getSelection()?.toString()?.trim() ?? '';
		}

		evt.preventDefault();
		evt.stopImmediatePropagation();
		this.show(selectedText);
	};

	private show(initialText = '') {
		this.initialText = initialText;
		this.isOpen = true;
		this.render();
	}

	private readonly hide = () => {
		this.isOpen = false;
		this.initialText = '';
		this.shadowRoot.mountComponent();
	};

	private render() {
		if (!this.isOpen || this.config === null) return;
		const { themeMode } = this.config;
		this.shadowRoot.mountComponent(
			React.createElement(QuickGrammarCheckPopup, {
				initialText: this.initialText,
				themeMode,
				closeHandler: this.hide,
			}),
		);
	}
}
