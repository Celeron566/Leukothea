import { z } from 'zod';

export type DecodePathError = {
	key: string;
	value: unknown;
	typeName: string;
	message?: string;
};

export type TryDecodeOptions = {
	/**
	 * Extra label for logs/errors, e.g. `backend:getConfig:response`.
	 */
	context?: string;
};

/**
 * Compact preview of a value for error messages (avoid dumping large payloads).
 */
export const summarizeDecodeValue = (value: unknown): string => {
	if (value === undefined) return 'undefined';
	if (value === null) return 'null';
	if (typeof value === 'string') {
		return value.length > 40
			? `string(length=${value.length})`
			: JSON.stringify(value);
	}
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}
	if (typeof value === 'bigint') {
		return `${value}n`;
	}
	if (typeof value === 'function') {
		return 'function';
	}
	if (typeof value === 'symbol') {
		return value.toString();
	}
	if (Array.isArray(value)) {
		return `array(length=${value.length})`;
	}
	if (typeof value === 'object') {
		const keys = Object.keys(value);
		const preview = keys.slice(0, 8).join(',');
		const suffix = keys.length > 8 ? ',…' : '';
		return `object(keys=[${preview}${suffix}])`;
	}
	return typeof value;
};

/**
 * Format path decode errors into a single diagnostic line.
 */
export const formatDecodeErrors = (errors: DecodePathError[], limit = 5): string => {
	if (errors.length === 0) return 'unknown decode failure';

	const parts = errors.slice(0, limit).map((error) => {
		const path = error.key.length > 0 ? error.key : '<root>';
		const expected = error.typeName || 'unknown';
		return `${path}: expected ${expected}, got ${summarizeDecodeValue(error.value)}`;
	});
	const more = errors.length > limit ? ` (+${errors.length - limit} more)` : '';
	return parts.join('; ') + more;
};

const getValueAtPath = (root: unknown, path: readonly (string | number)[]): unknown => {
	let current: unknown = root;
	for (const segment of path) {
		if (current === null || current === undefined || typeof current !== 'object') {
			return undefined;
		}
		current = (current as Record<string | number, unknown>)[segment];
	}
	return current;
};

const expectedTypeFromIssue = (issue: z.ZodIssue): string => {
	switch (issue.code) {
		case z.ZodIssueCode.invalid_type:
			return issue.expected;
		case z.ZodIssueCode.invalid_literal:
			return JSON.stringify(issue.expected);
		case z.ZodIssueCode.invalid_enum_value:
			return issue.options.join(' | ');
		case z.ZodIssueCode.invalid_string:
			return typeof issue.validation === 'string' ? issue.validation : 'string';
		default:
			return issue.message || issue.code;
	}
};

const collectIssues = (
	issues: readonly z.ZodIssue[],
	rootData: unknown,
	out: DecodePathError[],
	maxDepth = 3,
): void => {
	for (const issue of issues) {
		if (
			issue.code === z.ZodIssueCode.invalid_union &&
			maxDepth > 0 &&
			issue.unionErrors.length > 0
		) {
			for (const unionError of issue.unionErrors) {
				collectIssues(unionError.issues, rootData, out, maxDepth - 1);
			}
			continue;
		}

		out.push({
			key: issue.path.join('.'),
			value: getValueAtPath(rootData, issue.path),
			typeName: expectedTypeFromIssue(issue),
			message: issue.message,
		});
	}
};

const errorsFromZodError = (error: z.ZodError, rootData: unknown): DecodePathError[] => {
	const result: DecodePathError[] = [];
	collectIssues(error.issues, rootData, result);
	return result;
};

const getSchemaName = (schema: z.ZodTypeAny): string => {
	if (schema.description) return schema.description;
	const typeName = (schema._def as { typeName?: string } | undefined)?.typeName;
	if (typeof typeName === 'string' && typeName.length > 0) {
		return typeName.replace(/^Zod/, '') || 'Schema';
	}
	return 'Schema';
};

/**
 * Options bag for tryDecode (third-arg form without a default value).
 * Only `{ context?: string }` is accepted so real defaultData objects are not misdetected.
 */
const isTryDecodeOptions = (value: unknown): value is TryDecodeOptions => {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		return false;
	}

	const keys = Object.keys(value);
	return keys.every((key) => key === 'context');
};

/**
 * Try to decode value using a Zod schema and return parsed data or path errors.
 */
export function decodeStruct<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
):
	| { data: T; errors: null }
	| {
			data: null;
			errors: DecodePathError[];
	  } {
	const result = schema.safeParse(data);
	if (result.success) {
		return {
			data: result.data,
			errors: null,
		};
	}

	return {
		data: null,
		errors: errorsFromZodError(result.error, data),
	};
}

/**
 * Helper to decode data against a Zod schema.
 *
 * On failure throws `TypeError` containing the historical `Invalid type` token,
 * schema label, optional context, and path-level expected/got details.
 *
 * Call forms:
 * - `tryDecode(schema, data)` — throw on failure
 * - `tryDecode(schema, data, defaultData)` — return default on failure
 * - `tryDecode(schema, data, { context })` — throw with labeled context
 * - `tryDecode(schema, data, defaultData, { context })` — default + labeled error
 */
export function tryDecode<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
): T;
export function tryDecode<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
	defaultData: T,
): T;
export function tryDecode<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
	options: TryDecodeOptions,
): T;
export function tryDecode<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
	defaultData: T,
	options: TryDecodeOptions,
): T;
export function tryDecode<T>(
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	data: unknown,
	defaultDataOrOptions?: T | TryDecodeOptions,
	maybeOptions?: TryDecodeOptions,
): T {
	const result = schema.safeParse(data);
	if (result.success) {
		return result.data;
	}

	let defaultData: T | undefined;
	let hasDefault = false;
	let options: TryDecodeOptions | undefined;

	if (arguments.length >= 4) {
		hasDefault = true;
		defaultData = defaultDataOrOptions as T;
		options = maybeOptions;
	} else if (arguments.length === 3) {
		if (isTryDecodeOptions(defaultDataOrOptions)) {
			options = defaultDataOrOptions;
		} else {
			hasDefault = true;
			defaultData = defaultDataOrOptions as T;
		}
	}

	if (hasDefault) {
		return defaultData as T;
	}

	const pathErrors = errorsFromZodError(result.error, data);
	const details = formatDecodeErrors(pathErrors);
	const contextPrefix = options?.context ? `${options.context}: ` : '';
	const schemaName = getSchemaName(schema);
	// Keep the historical "Invalid type" token so existing greps/reports still match.
	const message = `${contextPrefix}Invalid type (${schemaName}): ${details}`;

	console.error(message, {
		context: options?.context,
		codec: schemaName,
		data,
		errors: pathErrors,
	});
	throw new TypeError(message);
}

const unwrapSchema = (schema: z.ZodTypeAny): z.ZodTypeAny => {
	let current: z.ZodTypeAny = schema;
	while (true) {
		if (
			current instanceof z.ZodOptional ||
			current instanceof z.ZodNullable ||
			current instanceof z.ZodDefault
		) {
			current = current._def.innerType;
			continue;
		}
		if (current instanceof z.ZodEffects) {
			current = current._def.schema;
			continue;
		}
		return current;
	}
};

/**
 * Validate type of value from a ZodObject schema by property path.
 */
export const checkTypeByPath = (
	schema: z.ZodObject<z.ZodRawShape>,
	path: string[],
	value: unknown,
): boolean => {
	let current: z.ZodTypeAny = schema;

	for (const segment of path) {
		const unwrapped = unwrapSchema(current);
		if (!(unwrapped instanceof z.ZodObject)) {
			return false;
		}

		const nextSchema = (unwrapped.shape as Record<string, z.ZodTypeAny | undefined>)[
			segment
		];
		if (nextSchema === undefined) {
			return false;
		}

		current = nextSchema;
	}

	return current.safeParse(value).success;
};
