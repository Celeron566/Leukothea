import { afterEach, describe, expect, test } from 'vitest';

import { addRequestHandler, sendBackgroundRequest } from '..';

describe('MV3 runtime messaging round-trip', () => {
	const cleanups: Array<() => void> = [];

	afterEach(() => {
		while (cleanups.length > 0) {
			cleanups.pop()?.();
		}
	});

	test('resolves async response via sendResponse + return true under fakeBrowser', async () => {
		cleanups.push(
			addRequestHandler('test:asyncEcho', async (data: { text: string }) => {
				await Promise.resolve();
				return { echoed: data.text };
			}),
		);

		const response = await sendBackgroundRequest('test:asyncEcho', {
			text: 'hello mv3',
		});

		expect(response).toEqual({ echoed: 'hello mv3' });
	});

	test('propagates async rejected TypeError across message boundary', async () => {
		cleanups.push(
			addRequestHandler('test:asyncFail', async () => {
				await Promise.resolve();
				throw new TypeError('Invalid payload for test');
			}),
		);

		const error = await sendBackgroundRequest('test:asyncFail').catch(
			(err: unknown) => err,
		);

		expect(error).toBeInstanceOf(TypeError);
		expect((error as TypeError).name).toBe('TypeError');
		expect((error as TypeError).message).toBe('Invalid payload for test');
	});
});
