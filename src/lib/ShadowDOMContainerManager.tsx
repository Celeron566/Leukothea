import React from 'react';
import { createRoot, Root } from 'react-dom/client';

import { getExtensionURL } from './browser';

// Set position explicitly
const rootContainerStyles = {
	all: 'unset',
	position: 'absolute',
	top: 0,
	left: 0,
} satisfies React.CSSProperties;

/**
 * Native closed Shadow DOM container manager powered by React 19 createRoot.
 */
export class ShadowDOMContainerManager {
	private root: HTMLElement | null = null;
	private shadowRoot: ShadowRoot | null = null;
	private mountNode: HTMLDivElement | null = null;
	private reactRoot: Root | null = null;

	private readonly styles: string[];

	/** Paths that finished loading (or failed) for the current style set. */
	private readonly loadedStyles = new Set<string>();

	/** Once true, never hide the host for style loading again. */
	private stylesReady = false;

	constructor(options?: { styles?: string[] }) {
		const { styles } = options ?? {};
		this.styles = styles ?? [];
		if (this.styles.length === 0) {
			this.stylesReady = true;
		}
	}

	public createRootNode() {
		if (this.root !== null) return this.root;

		this.root = document.createElement('div');
		document.body.appendChild(this.root);

		for (const [name, value] of Object.entries(rootContainerStyles)) {
			this.root.style.setProperty(name, String(value));
		}

		this.shadowRoot = this.root.attachShadow({ mode: 'closed' });

		for (const path of this.styles) {
			const link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = getExtensionURL(path);
			this.bindStyleLink(path)(link);
			this.shadowRoot.appendChild(link);
		}

		this.mountNode = document.createElement('div');
		for (const [name, value] of Object.entries(rootContainerStyles)) {
			this.mountNode.style.setProperty(name, String(value));
		}
		this.shadowRoot.appendChild(this.mountNode);

		return this.root;
	}

	public removeRootNode() {
		if (this.root === null) return;

		this.unmountComponent();
		this.root.remove();
		this.root = null;
		this.shadowRoot = null;
		this.mountNode = null;
		this.loadedStyles.clear();
		// Keep stylesReady if styles were already loaded once in this manager lifetime
		// so a recreate after accidental DOM wipe does not flash unstyled content again
		// with cached CSS.
	}

	public getRootNode() {
		return this.root;
	}

	/**
	 * Mount stylesheet shell only so the first real UI paint is not unstyled.
	 * Safe to call after createRootNode(); no-op when there are no styles.
	 */
	public preloadStyles = () => {
		if (this.styles.length === 0 || this.stylesReady) return;
		this.mountComponent();
	};

	public mountComponent = (child?: React.ReactNode) => {
		if (this.root === null || this.mountNode === null) return;

		// #123 attach root node again on the page, for cases when whole DOM was replaced
		if (!document.body.contains(this.root)) {
			document.body.appendChild(this.root);
		}

		// Hide host until CSS is ready so unstyled popup content does not flash top-left.
		if (!this.stylesReady && child !== undefined && child !== null) {
			this.root.style.visibility = 'hidden';
		}

		if (this.reactRoot === null) {
			this.reactRoot = createRoot(this.mountNode);
		}

		this.reactRoot.render(child ?? null);

		if (this.styles.length === 0) {
			this.markStylesReady();
		}
	};

	public unmountComponent = () => {
		if (this.reactRoot !== null) {
			this.reactRoot.unmount();
			this.reactRoot = null;
		}
	};

	/**
	 * Attach load/error listeners so cached stylesheets that skip a late
	 * load event still mark ready (link.sheet is non-null once applied).
	 */
	private readonly bindStyleLink = (path: string) => (el: HTMLLinkElement) => {
		if (el.dataset.styleSettled === '1') return;

		const settle = () => {
			if (el.dataset.styleSettled === '1') return;
			el.dataset.styleSettled = '1';
			this.onStyleSettled(path);
		};

		el.addEventListener('load', settle, { once: true });
		el.addEventListener('error', settle, { once: true });

		// Already applied from cache (common after preload / second open).
		if (el.sheet !== null) {
			settle();
			return;
		}

		// Never leave the host hidden forever if load events are swallowed.
		window.setTimeout(settle, 2000);
	};

	private readonly onStyleSettled = (path: string) => {
		this.loadedStyles.add(path);
		if (this.styles.every((stylePath) => this.loadedStyles.has(stylePath))) {
			this.markStylesReady();
		}
	};

	private markStylesReady() {
		if (this.stylesReady && this.root?.style.visibility !== 'hidden') return;
		this.stylesReady = true;
		if (this.root !== null) {
			this.root.style.visibility = '';
		}
	}
}
