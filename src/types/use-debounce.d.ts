declare module 'use-debounce' {
	export interface DebouncedState<T extends (...args: any[]) => any> {
		(...args: Parameters<T>): ReturnType<T> | undefined;
		cancel: () => void;
		flush: () => ReturnType<T> | undefined;
		isPending: () => boolean;
	}

	export function useDebounce<T>(
		value: T,
		delay: number,
	): [T, DebouncedState<(value: T) => void>];
}
