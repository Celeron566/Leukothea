import {
	createObservableStore,
	ObservableStore,
	ReadonlyObservableStore,
	updateNotEqualProps,
} from '../../lib/store/observableStore';
import { getConfig, pingBackend } from '../../messaging/client';
import { onAppConfigUpdated } from '../../messaging/events';
import { AppConfigType } from '../../types/runtime';

export class ClientConfig {
	private store: ObservableStore<AppConfigType> | null = null;

	private readonly cleanupCallbacks: (() => void)[] = [];
	public async getStore(): Promise<ReadonlyObservableStore<AppConfigType>> {
		if (this.store === null) {
			// TODO: add deadline
			// Wait load background script
			await pingBackend({ delay: 100 });

			const state = await getConfig();
			const store = createObservableStore(state, {
				reducer: updateNotEqualProps,
			});
			this.store = store;

			const unsubscribeRequestHandler = onAppConfigUpdated((config) => {
				store.setState(config);
			});

			this.cleanupCallbacks.push(unsubscribeRequestHandler);
		}

		return this.store;
	}

	public disconnect() {
		if (this.store === null) return;

		this.cleanupCallbacks.forEach((cleanup) => {
			cleanup();
		});
		this.cleanupCallbacks.length = 0;
		this.store = null;
	}
}
