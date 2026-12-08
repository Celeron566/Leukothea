import { DependencyList, Dispatch, SetStateAction, useState } from 'react';

import { useLatestCallback } from './useLatestCallback';

/**
 * Like `useState` but with proxy
 *
 * Return [value, setterWithProxy, originalSetter]
 */
export const useStateWithProxy = <S>(
	initialState: S | (() => S),
	proxy?: (value: SetStateAction<S>, setter: Dispatch<SetStateAction<S>>) => void,
	_deps?: DependencyList,
): [S, Dispatch<SetStateAction<S>>, Dispatch<SetStateAction<S>>] => {
	const [value, setter] = useState<S>(initialState);

	const proxySetter: Dispatch<SetStateAction<S>> = useLatestCallback((newValue) => {
		if (proxy !== undefined) {
			proxy(newValue, setter);
		} else {
			setter(newValue);
		}
	});

	return [value, proxySetter, setter];
};
