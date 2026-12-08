import { subscribeWithSelector } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

import { deepEqual } from '../utils/object';

export interface ReadonlyObservableStore<T> {
	getState: () => T;
	/**
	 * Subscribes to subsequent state changes (does not fire on initial subscription).
	 */
	subscribe: (listener: (state: T, prevState: T) => void) => () => void;
	/**
	 * Subscribes and fires immediately with current state (like Effector `$store.watch`).
	 */
	watch: (listener: (state: T, prevState?: T) => void) => () => void;
}

export interface ObservableStore<T> extends ReadonlyObservableStore<T> {
	setState: (next: T | ((prev: T) => T)) => void;
}

interface StoreEnvelope<T> {
	value: T;
}

/**
 * Merges `newState` into `state` while preserving existing property references
 * whenever a top-level property is deeply equal.
 * Returns the original `state` reference if no top-level property changed.
 */
export const updateNotEqualProps = <T extends Record<string, any>>(
	state: T,
	newState: T,
): T => {
	let hasChanges = false;
	const merged: Record<string, unknown> = { ...state };

	for (const key of Object.keys(newState)) {
		if (
			!Object.prototype.hasOwnProperty.call(state, key) ||
			!deepEqual(state[key], newState[key])
		) {
			merged[key] = newState[key];
			hasChanges = true;
		}
	}

	for (const key of Object.keys(state)) {
		if (!Object.prototype.hasOwnProperty.call(newState, key)) {
			delete merged[key];
			hasChanges = true;
		}
	}

	return hasChanges ? (merged as T) : state;
};

export interface CreateObservableStoreOptions<T> {
	equalityFn?: (a: T, b: T) => boolean;
	/**
	 * Optional reducer applied to `(prevState, nextState)` when `setState` is called.
	 */
	reducer?: (prevState: T, nextState: T) => T;
}

export const createObservableStore = <T>(
	initialState: T,
	options: CreateObservableStoreOptions<T> = {},
): ObservableStore<T> => {
	const { equalityFn = Object.is, reducer } = options;
	const store = createStore<StoreEnvelope<T>>()(
		subscribeWithSelector(() => ({ value: initialState })),
	);

	return {
		getState: () => store.getState().value,
		setState: (next) => {
			store.setState((prevEnvelope) => {
				const rawNext =
					typeof next === 'function'
						? (next as (prev: T) => T)(prevEnvelope.value)
						: next;
				const nextValue = reducer
					? reducer(prevEnvelope.value, rawNext)
					: rawNext;
				if (equalityFn(prevEnvelope.value, nextValue)) {
					return prevEnvelope;
				}
				return { value: nextValue };
			});
		},
		subscribe: (listener) =>
			store.subscribe(
				(envelope) => envelope.value,
				(value, prevValue) => {
					listener(value, prevValue);
				},
				{ equalityFn },
			),
		watch: (listener) => {
			let active = true;
			const current = store.getState().value;
			const unsubscribe = store.subscribe(
				(envelope) => envelope.value,
				(value, prevValue) => {
					if (!active) return;
					listener(value, prevValue);
				},
				{ equalityFn },
			);
			listener(current);
			return () => {
				active = false;
				unsubscribe();
			};
		},
	};
};

export const selectStore = <T, U>(
	source: ReadonlyObservableStore<T>,
	selector: (state: T) => U,
	equalityFn: (a: U, b: U) => boolean = deepEqual,
): ReadonlyObservableStore<U> => ({
	getState: () => selector(source.getState()),
	subscribe: (listener) => {
		let prevSelected = selector(source.getState());
		return source.subscribe((nextState) => {
			const nextSelected = selector(nextState);
			if (!equalityFn(prevSelected, nextSelected)) {
				const prev = prevSelected;
				prevSelected = nextSelected;
				listener(nextSelected, prev);
			}
		});
	},
	watch: (listener) => {
		let active = true;
		let prevSelected = selector(source.getState());
		const unsubscribe = source.subscribe((nextState) => {
			if (!active) return;
			const nextSelected = selector(nextState);
			if (!equalityFn(prevSelected, nextSelected)) {
				const prev = prevSelected;
				prevSelected = nextSelected;
				listener(nextSelected, prev);
			}
		});
		listener(prevSelected);
		return () => {
			active = false;
			unsubscribe();
		};
	},
});

type StoreValues<T extends Record<string, ReadonlyObservableStore<any>>> = {
	[K in keyof T]: ReturnType<T[K]['getState']>;
};

export const combineStores = <T extends Record<string, ReadonlyObservableStore<any>>>(
	stores: T,
): ReadonlyObservableStore<StoreValues<T>> => {
	const readCombined = (): StoreValues<T> => {
		const result: Record<string, unknown> = {};
		for (const key of Object.keys(stores)) {
			result[key] = stores[key].getState();
		}
		return result as StoreValues<T>;
	};

	const keys = Object.keys(stores);
	let cachedSnapshot = readCombined();

	const getSnapshot = (): StoreValues<T> => {
		let changed = false;
		const next: Record<string, unknown> = {};
		for (const key of keys) {
			const val = stores[key].getState();
			next[key] = val;
			if (!Object.is(cachedSnapshot[key], val)) {
				changed = true;
			}
		}
		if (changed) {
			cachedSnapshot = next as StoreValues<T>;
		}
		return cachedSnapshot;
	};

	const listeners = new Set<
		(state: StoreValues<T>, prevState: StoreValues<T>) => void
	>();
	let unsubscribeCallbacks: (() => void)[] | null = null;

	const attachChildren = () => {
		if (unsubscribeCallbacks !== null) return;
		unsubscribeCallbacks = keys.map((key) =>
			stores[key].subscribe(() => {
				const prev = cachedSnapshot;
				const next = getSnapshot();
				if (!Object.is(prev, next)) {
					for (const listener of [...listeners]) {
						listener(next, prev);
					}
				}
			}),
		);
	};

	const detachChildrenIfIdle = () => {
		if (listeners.size === 0 && unsubscribeCallbacks !== null) {
			for (const unsubscribe of unsubscribeCallbacks) unsubscribe();
			unsubscribeCallbacks = null;
		}
	};

	return {
		getState: getSnapshot,
		subscribe: (listener) => {
			getSnapshot();
			attachChildren();
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
				detachChildrenIfIdle();
			};
		},
		watch: (listener) => {
			let active = true;
			const current = getSnapshot();
			attachChildren();
			const wrapped = (state: StoreValues<T>, prev: StoreValues<T>) => {
				if (!active) return;
				listener(state, prev);
			};
			listeners.add(wrapped);
			listener(current);
			return () => {
				active = false;
				listeners.delete(wrapped);
				detachChildrenIfIdle();
			};
		},
	};
};
