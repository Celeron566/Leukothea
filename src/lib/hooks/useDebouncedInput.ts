import { useEffect, useState } from 'react';

export const useDebouncedInput = (initValue = '', delay = 500) => {
	const [value, setValue] = useState(initValue);
	const [debouncedValue, setDebouncedValue] = useState(initValue);

	useEffect(() => {
		// Immediately flush for empty input
		if (value === '') {
			setDebouncedValue('');
			return;
		}

		const timer = window.setTimeout(() => {
			setDebouncedValue(value);
		}, delay);

		return () => {
			window.clearTimeout(timer);
		};
	}, [delay, value]);

	return {
		value,
		setValue,
		debouncedValue,
	} as const;
};
