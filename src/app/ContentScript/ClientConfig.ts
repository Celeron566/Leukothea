import { createEvent, createStore, Store } from 'effector';

import { updateNotEqualProps } from '../../lib/effector/reducers';
import { getConfig, pingBackend } from '../../messaging/client';
import { onAppConfigUpdated } from '../../messaging/events';
import { AppConfigType } from '../../types/runtime';

export class ClientConfig {
	private store: Store<AppConfigType> | null = null;
	private readonly updateData = createEvent<AppConfigType>();

	private readonly cleanupCallbacks: (() => void)[] = [];
	public async getStore() {
		if (this.store === null) {
			// TODO: add deadline
			// Wait load background script
			await pingBackend({ delay: 100 });

			const state = await getConfig();
			this.store = createStore(state);
			this.store.on(this.updateData, updateNotEqualProps);

			const unsubscribeRequestHandler = onAppConfigUpdated((config) => {
				this.updateData(config);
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
		this.store = null;
	}
}
