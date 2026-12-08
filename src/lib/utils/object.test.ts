import { describe, expect, test } from 'vitest';

import { deepEqual, getByPath, setByPath } from './object';

describe('object utilities', () => {
	describe('deepEqual', () => {
		test('compares primitives, NaN, arrays, dates, regexps, and nested objects', () => {
			expect(deepEqual(1, 1)).toBe(true);
			expect(deepEqual(1, 2)).toBe(false);
			expect(deepEqual(NaN, NaN)).toBe(true);
			expect(deepEqual(null, {})).toBe(false);
			expect(deepEqual([1, { a: 'x' }], [1, { a: 'x' }])).toBe(true);
			expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
			expect(deepEqual({ a: 1, b: { c: true } }, { b: { c: true }, a: 1 })).toBe(
				true,
			);
			expect(deepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(false);
			expect(
				deepEqual(
					new Date('2026-01-01T00:00:00Z'),
					new Date('2026-01-01T00:00:00Z'),
				),
			).toBe(true);
			expect(deepEqual(/abc/gi, /abc/gi)).toBe(true);
			expect(deepEqual(/abc/g, /abc/i)).toBe(false);
		});
	});

	describe('getByPath', () => {
		test('reads nested values by string path, bracket path, or segment array', () => {
			const sample = {
				translator: { module: 'LLMTranslator', options: [{ model: 'gpt-4o' }] },
			};

			expect(getByPath(sample, 'translator.module')).toBe('LLMTranslator');
			expect(getByPath(sample, ['translator', 'options', '0', 'model'])).toBe(
				'gpt-4o',
			);
			expect(getByPath(sample, 'translator.options[0].model')).toBe('gpt-4o');
			expect(getByPath(sample, 'translator.missing', 'fallback')).toBe('fallback');
			expect(getByPath(sample, '__proto__.polluted')).toBeUndefined();
			expect(getByPath(null, 'a.b', 'none')).toBe('none');
		});
	});

	describe('setByPath', () => {
		test('sets nested values, creates intermediate objects, and blocks unsafe segments', () => {
			const target: Record<string, unknown> = { a: { b: 1 } };
			setByPath(target, 'a.b', 2);
			setByPath(target, 'nested.deep.flag', true);
			setByPath(target, 'list[0].name', 'first');

			expect(target).toEqual({
				a: { b: 2 },
				nested: { deep: { flag: true } },
				list: [{ name: 'first' }],
			});

			expect(() => setByPath(target, '__proto__.polluted', true)).toThrow(
				TypeError,
			);
			expect(() => setByPath(target, ['constructor', 'prototype'], true)).toThrow(
				TypeError,
			);
			expect(({} as Record<string, unknown>).polluted).toBeUndefined();
		});
	});
});
