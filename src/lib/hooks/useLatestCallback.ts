import { useCallback, useEffect, useRef } from 'react';

/**
 * Returns a callback with a stable identity across renders that always invokes
 * the latest function closure passed to it.
 */
export const useLatestCallback = <TArgs extends unknown[], TReturn>(
	fn: (...args: TArgs) => TReturn,
): ((...args: TArgs) => TReturn) => {
	const fnRef = useRef(fn);
	useEffect(() => {
		fnRef.current = fn;
	});

	return useCallback((...args: TArgs) => fnRef.current(...args), []);
};
