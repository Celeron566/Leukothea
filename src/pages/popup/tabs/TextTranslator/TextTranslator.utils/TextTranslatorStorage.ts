import { browser } from 'wxt/browser';
import { z } from 'zod';

import { tryDecode } from '../../../../../lib/types';
import { LangCode, LangCodeWithAuto } from '../../../../../types/runtime';

const storageSignature = z
	.object({
		from: LangCodeWithAuto,
		to: LangCode,
		translate: z
			.object({
				originalText: z.string(),
				translatedText: z.string().nullable(),
			})
			.nullable(),
	})
	.nullable();

export type TextTranslatorData = z.infer<typeof storageSignature>;

export class TextTranslatorStorage {
	private readonly storeName = 'TextTranslatorStorage';

	/**
	 * Default data
	 */
	private readonly defaultData: TextTranslatorData = null;

	public getData = async () => {
		const storeName = this.storeName;
		const { [storeName]: tabData } = await browser.storage.local.get(storeName);

		const { defaultData } = this;
		if (tabData === undefined) return defaultData;

		return tryDecode(storageSignature, tabData, defaultData);
	};

	public setData = async (data: TextTranslatorData) => {
		// Verify data
		tryDecode(storageSignature, data, {
			context: 'TextTranslatorStorage.setData',
		});

		const storeName = this.storeName;
		await browser.storage.local.set({ [storeName]: data });
	};

	public updateData = async (data: Partial<TextTranslatorData>) => {
		const actualData = await this.getData();

		// Protect from null
		if (actualData === null) throw new TypeError('Cant merge with null');

		await this.setData({
			...actualData,
			...data,
		} as TextTranslatorData);
	};

	public clear = async () => {
		await this.setData(null);
	};

	public forgetText = async () => {
		const data = await this.getData();

		if (data === null) return;

		await this.setData({
			...data,
			translate: null,
		});
	};
}
