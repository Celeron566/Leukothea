const FORBIDDEN_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

const isPlainOrArrayObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

/**
 * Deep structural equality for JSON-like objects, arrays, Dates, RegExps, Sets, Maps, and primitives.
 */
export const deepEqual = (a: unknown, b: unknown): boolean => {
	if (a === b) return true;
	if (Number.isNaN(a) && Number.isNaN(b)) return true;

	if (!isPlainOrArrayObject(a) || !isPlainOrArrayObject(b)) {
		return false;
	}

	if (a instanceof Date || b instanceof Date) {
		return (
			a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime())
		);
	}

	if (a instanceof RegExp || b instanceof RegExp) {
		return (
			a instanceof RegExp &&
			b instanceof RegExp &&
			a.source === b.source &&
			a.flags === b.flags
		);
	}

	if (a instanceof Set || b instanceof Set) {
		if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) {
			return false;
		}
		for (const item of a) {
			if (b.has(item)) continue;
			let found = false;
			for (const candidate of b) {
				if (deepEqual(item, candidate)) {
					found = true;
					break;
				}
			}
			if (!found) return false;
		}
		return true;
	}

	if (a instanceof Map || b instanceof Map) {
		if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) {
			return false;
		}
		for (const [key, val] of a.entries()) {
			if (!b.has(key) || !deepEqual(val, b.get(key))) {
				return false;
			}
		}
		return true;
	}

	const aIsArray = Array.isArray(a);
	const bIsArray = Array.isArray(b);
	if (aIsArray || bIsArray) {
		if (!aIsArray || !bIsArray || a.length !== b.length) {
			return false;
		}
		for (let i = 0; i < a.length; i += 1) {
			if (!deepEqual(a[i], b[i])) return false;
		}
		return true;
	}

	const keysA = Object.keys(a);
	const keysB = Object.keys(b);
	if (keysA.length !== keysB.length) return false;

	for (const key of keysA) {
		if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
		if (!deepEqual(a[key], b[key])) return false;
	}

	return true;
};

const parsePath = (path: string | readonly string[]): string[] => {
	if (typeof path !== 'string') {
		return [...path];
	}

	if (path.length === 0) return [];
	return path
		.replace(/\[(\d+)\]/g, '.$1')
		.split('.')
		.filter(Boolean);
};

/**
 * Safely reads a nested property by dot/bracket path or segment array.
 */
export const getByPath = <T = unknown>(
	obj: unknown,
	path: string | readonly string[],
	defaultValue?: T,
): T => {
	const segments = parsePath(path);
	if (segments.length === 0) {
		return (obj === undefined ? defaultValue : obj) as T;
	}

	let current: unknown = obj;
	for (const segment of segments) {
		if (FORBIDDEN_PATH_SEGMENTS.has(segment)) {
			return defaultValue as T;
		}
		if (
			current === null ||
			(typeof current !== 'object' && typeof current !== 'function')
		) {
			return defaultValue as T;
		}
		if (!Object.prototype.hasOwnProperty.call(current, segment)) {
			return defaultValue as T;
		}
		current = (current as Record<string, unknown>)[segment];
	}

	return (current === undefined ? defaultValue : current) as T;
};

/**
 * Mutates an object at a nested path while blocking prototype-pollution segments.
 */
export const setByPath = (
	obj: Record<string, unknown>,
	path: string | readonly string[],
	value: unknown,
): void => {
	const segments = parsePath(path);
	if (segments.length === 0) return;

	for (const segment of segments) {
		if (FORBIDDEN_PATH_SEGMENTS.has(segment)) {
			throw new TypeError(`Unsafe property path segment "${segment}"`);
		}
	}

	let current: Record<string, unknown> = obj;
	for (let i = 0; i < segments.length - 1; i += 1) {
		const segment = segments[i];
		const nextValue = current[segment];
		if (!isPlainOrArrayObject(nextValue)) {
			const nextSegment = segments[i + 1];
			current[segment] = /^\d+$/.test(nextSegment) ? [] : {};
		}
		current = current[segment] as Record<string, unknown>;
	}

	current[segments[segments.length - 1]] = value;
};
