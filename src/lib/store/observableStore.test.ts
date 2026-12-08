import { describe, expect, test, vi } from 'vitest';

import {
	combineStores,
	createObservableStore,
	selectStore,
	updateNotEqualProps,
} from './observableStore';

describe('observableStore', () => {
	test('supports subscribe (updates only) and watch (immediate + updates)', () => {
		const store = createObservableStore({ count: 0, label: 'init' });
		const subListener = vi.fn();
		const watchListener = vi.fn();

		const unsub = store.subscribe(subListener);
		const unwatch = store.watch(watchListener);

		expect(subListener).not.toHaveBeenCalled();
		expect(watchListener).toHaveBeenCalledTimes(1);
		expect(watchListener).toHaveBeenLastCalledWith({ count: 0, label: 'init' });

		store.setState((prev) => ({ ...prev, count: 1 }));
		expect(subListener).toHaveBeenCalledTimes(1);
		expect(subListener).toHaveBeenLastCalledWith(
			{ count: 1, label: 'init' },
			{ count: 0, label: 'init' },
		);
		expect(watchListener).toHaveBeenCalledTimes(2);

		unsub();
		unwatch();

		store.setState({ count: 2, label: 'done' });
		expect(subListener).toHaveBeenCalledTimes(1);
		expect(watchListener).toHaveBeenCalledTimes(2);
	});

	test('selectStore emits only when selected slice changes by equalityFn', () => {
		const source = createObservableStore({
			nested: { enabled: true },
			unrelated: 'a',
		});

		const $nested = selectStore(source, (s) => s.nested);
		const listener = vi.fn();
		const unsub = $nested.subscribe(listener);

		// Deeply equal replacement for `nested`, changed `unrelated`
		source.setState({
			nested: { enabled: true },
			unrelated: 'b',
		});
		expect(listener).not.toHaveBeenCalled();

		// Real change to `nested`
		source.setState({
			nested: { enabled: false },
			unrelated: 'b',
		});
		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener).toHaveBeenCalledWith({ enabled: false }, { enabled: true });

		unsub();
	});

	test('updateNotEqualProps preserves unchanged references and returns same root when identical', () => {
		const sub = { a: 1 };
		const prev = { sub, name: 'first' };

		const identical = updateNotEqualProps(prev, { sub: { a: 1 }, name: 'first' });
		expect(identical).toBe(prev);

		const changed = updateNotEqualProps(prev, { sub: { a: 1 }, name: 'second' });
		expect(changed).not.toBe(prev);
		expect(changed.sub).toBe(sub);
		expect(changed.name).toBe('second');
	});

	test('combineStores reacts to child store changes and detaches cleanly', () => {
		const $a = createObservableStore(1);
		const $b = createObservableStore('hello');
		const $combined = combineStores({ a: $a, b: $b });

		const listener = vi.fn();
		const unwatch = $combined.watch(listener);

		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener).toHaveBeenLastCalledWith({ a: 1, b: 'hello' });

		$a.setState(2);
		expect(listener).toHaveBeenCalledTimes(2);
		expect(listener).toHaveBeenLastCalledWith(
			{ a: 2, b: 'hello' },
			{ a: 1, b: 'hello' },
		);

		unwatch();
		$b.setState('world');
		expect(listener).toHaveBeenCalledTimes(2);
	});
});
