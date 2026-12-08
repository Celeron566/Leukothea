import React from 'react';

import { ShadowDOMContainerManager } from '../../../lib/ShadowDOMContainerManager';
import { ReadonlyObservableStore } from '../../../lib/store/observableStore';
import { AppConfigType } from '../../../types/runtime';

import { ExtractedPageContent, extractPageContent } from './extractPageContent';
import { PageSummarizerPopup } from './PageSummarizerPopup';

export class PageSummarizerManager {
	private readonly $state: ReadonlyObservableStore<{
		themeMode: AppConfigType['themeMode'];
	}>;

	private readonly shadowRoot: ShadowDOMContainerManager;
	private config: {
		themeMode: AppConfigType['themeMode'];
	} | null = null;
	private isOpen = false;
	private requestId = 0;
	private pageContent: ExtractedPageContent | null = null;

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
		this.shadowRoot.preloadStyles();

		this.$state.watch((state) => {
			this.config = state;
			if (this.isOpen) this.render();
		});

		this.shadowRoot.getRootNode()?.addEventListener('keydown', this.onShadowKeyDown);
	}

	public stop() {
		this.shadowRoot
			.getRootNode()
			?.removeEventListener('keydown', this.onShadowKeyDown);
		this.hide();
		this.shadowRoot.unmountComponent();
		this.shadowRoot.removeRootNode();
	}

	public readonly summarizeCurrentPage = () => {
		this.pageContent = extractPageContent(document);
		this.requestId += 1;
		this.isOpen = true;
		this.render();
	};

	private readonly onShadowKeyDown = (evt: KeyboardEvent) => {
		if (evt.key === 'Escape' || evt.key === 'Esc') {
			evt.preventDefault();
			evt.stopImmediatePropagation();
			if (this.isOpen) this.hide();
			return;
		}
		evt.stopImmediatePropagation();
	};

	private readonly hide = () => {
		this.isOpen = false;
		this.pageContent = null;
		this.shadowRoot.mountComponent();
	};

	private render() {
		if (!this.isOpen || this.config === null || this.pageContent === null) return;
		const { themeMode } = this.config;
		this.shadowRoot.mountComponent(
			React.createElement(PageSummarizerPopup, {
				pageContent: this.pageContent,
				requestId: this.requestId,
				themeMode,
				closeHandler: this.hide,
			}),
		);
	}
}
