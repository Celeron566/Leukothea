import type { AppConfigType } from '../../../types/runtime';
import type { ObservableAsyncStorage } from '../../ConfigStorage/ConfigStorage';

import type { Background } from '..';

export type HandlerContext = {
	config: ObservableAsyncStorage<AppConfigType>;
	backgroundContext: Background;
};
