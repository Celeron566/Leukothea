import { defineContentScript } from 'wxt/utils/define-content-script';

import { ContentScript } from '../app/ContentScript';

import '../styles/theme.css';

export default defineContentScript({
	matches: ['*://*/*'],
	cssInjectionMode: 'manual',
	main() {
		void ContentScript.main();
	},
});
