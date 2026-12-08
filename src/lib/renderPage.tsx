import { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

import { ThemedPage } from './theme/ThemedPage';
import { applyRootTheme, ThemeMode } from './theme/themeMode';

import '../styles/theme.css';

type Options = {
	title?: string;
	styles?: string[];
	scripts?: string[];
	/**
	 * Static fallback theme applied before config loads.
	 */
	theme?: ThemeMode;
	/**
	 * When true (default), wrap the page so themeMode from config is applied
	 * and updates live when settings change.
	 */
	followConfigTheme?: boolean;
	rootNode?: Element | null;
	PageComponent: ComponentType;
};

/**
 * Helper for rendering standalone extension pages with React 19 createRoot.
 */
export const renderPage = ({
	title,
	theme,
	followConfigTheme = true,
	PageComponent,
	rootNode = document.body.querySelector('#root'),
}: Options) => {
	if (title !== undefined) {
		document.title = title;
	}

	if (theme !== undefined) {
		applyRootTheme(theme);
	} else if (followConfigTheme) {
		applyRootTheme('auto');
	}

	const Root = followConfigTheme
		? () => <ThemedPage PageComponent={PageComponent} />
		: PageComponent;

	function render() {
		if (rootNode !== null && rootNode instanceof HTMLElement) {
			createRoot(rootNode).render(<Root />);
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', render);
	} else {
		render();
	}
};
