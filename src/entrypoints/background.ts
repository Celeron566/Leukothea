import { defineBackground } from 'wxt/utils/define-background';

import { App } from '../app';

export default defineBackground(() => {
	void App.main();
});
