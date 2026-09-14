import { BrowserThemeInfo } from './BrowserThemeInfo';

/**
 * Select implementation of `ThemeInfo` to explore browser theme
 *
 * Uses offscreen document prefers-color-scheme media query
 */
export const getBrowserThemeInfo = () => {
	return BrowserThemeInfo;
};

export * from './ThemeInfo';
