import { FC, ReactNode, useCallback } from 'react';

import { Hotkey } from '../../../../components/controls/Hotkey';
import { Button } from '../../../../components/ui/Button';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { Input } from '../../../../components/ui/Input';
import { Select } from '../../../../components/ui/Select';
import { Textarea } from '../../../../components/ui/Textarea';
import { deepEqual, getByPath } from '../../../../lib/utils/object';
import { AppConfigType } from '../../../../types/runtime';

import { OptionSection } from '../OptionSection/OptionSection';
import { PageSection } from '../PageSection/PageSection';

export interface OptionSelectList {
	type: 'SelectList';
	options: {
		id: string;
		content: string;
	}[];
}

export interface OptionInputNumber {
	type: 'InputNumber';
}

export interface OptionInputText {
	type: 'InputText';
	password?: boolean;
	placeholder?: string;
	spellCheck?: boolean;
}

export interface OptionInputTextWithSuggestions {
	type: 'InputTextWithSuggestions';
	placeholder?: string;
	spellCheck?: boolean;
	password?: boolean;
	/** Suggestion ids; current value need not be in the list */
	suggestions: string[];
	/** Optional secondary control (e.g. Refresh models) */
	action?: {
		text: string;
		action: () => void;
		disabled?: boolean;
		pending?: boolean;
	};
}

export interface OptionInputTextarea {
	type: 'InputTextarea';
	placeholder?: string;
	spellCheck?: boolean;
	rows?: number;
}

export interface OptionInputMultilineFromArray {
	type: 'InputMultilineFromArray';
}

export interface OptionCheckbox {
	type: 'Checkbox';
	reverse?: boolean;
	text?: string;
}

export interface OptionCheckboxGroup {
	type: 'CheckboxGroup';
	valueMap: string[];
	options: OptionCheckbox[];
}

export interface OptionButton {
	type: 'Button';
	text: string;
	view?: 'default' | 'action';
	disabled?: boolean;
	action: () => void;
}

export interface OptionHotkey {
	type: 'Hotkey';
}

export interface OptionItem {
	title?: string;
	description?: ReactNode;
	path?: string;
	optionContent:
		| OptionSelectList
		| OptionInputNumber
		| OptionInputText
		| OptionInputTextWithSuggestions
		| OptionInputTextarea
		| OptionInputMultilineFromArray
		| OptionCheckbox
		| OptionCheckboxGroup
		| OptionButton
		| OptionHotkey;
}

export interface OptionsGroup {
	title: string;
	titleSize?: 1 | 2 | 3 | 4 | 5 | 6;
	groupContent: (OptionsGroup | OptionItem | undefined)[];
}

interface OptionsTreeProps {
	tree: OptionsGroup[];
	config: AppConfigType;
	modifiedConfig: null | Record<string, any>;
	errors?: Record<string, string>;
	setOptionValue: (name: string, value: any) => void;
}

export const OptionsTree: FC<OptionsTreeProps> = ({
	tree,
	config,
	modifiedConfig,
	errors = {},
	setOptionValue,
}) => {
	const setOptionValueProxy = useCallback(
		(name: string | undefined, value: any) => {
			if (name === undefined) return;
			setOptionValue(name, value);
		},
		[setOptionValue],
	);

	const renderOption = useCallback(
		({ path, optionContent: option }: OptionItem, value: any, error?: string) => {
			switch (option.type) {
				case 'Checkbox': {
					const reverse = option.reverse ?? false;
					const checked = value === undefined ? undefined : reverse != !!value;
					return (
						<Checkbox
							checked={checked}
							onCheckedChange={(nextChecked) => {
								setOptionValueProxy(path, reverse != nextChecked);
							}}
							label={option.text}
						/>
					);
				}
				case 'Hotkey': {
					return (
						<Hotkey
							value={value}
							onChange={(nextValue) => {
								setOptionValueProxy(path, nextValue);
							}}
						/>
					);
				}
				case 'CheckboxGroup': {
					if (!Array.isArray(value)) {
						throw new TypeError('value is not array');
					}

					return (
						<div className="flex flex-wrap items-center gap-[12px]">
							{option.options.map((checkbox, index) => {
								const optionName = option.valueMap[index];
								const valueIndex = value.indexOf(optionName);
								const isExistValue = valueIndex !== -1;
								const checked =
									(checkbox.reverse ?? false) !== isExistValue;
								return (
									<Checkbox
										key={index}
										checked={checked}
										onCheckedChange={(nextChecked) => {
											setOptionValueProxy(
												path,
												value
													.filter((val) => val !== optionName)
													.concat(
														(checkbox.reverse ?? false) !==
															nextChecked
															? [optionName]
															: [],
													),
											);
										}}
										label={checkbox.text}
									/>
								);
							})}
						</div>
					);
				}
				case 'Button':
					return (
						<Button
							view={option.view ?? 'default'}
							onPress={option.action}
							disabled={option.disabled}
						>
							{option.text}
						</Button>
					);
				case 'InputMultilineFromArray':
					return (
						<Textarea
							autoResize
							error={error !== undefined}
							value={Array.isArray(value) ? value.join('\n') : ''}
							spellCheck={false}
							onInputText={(nextValue) => {
								const parsedArray = nextValue.split('\n');
								setOptionValueProxy(
									path,
									parsedArray.length === 1 && parsedArray[0] === ''
										? []
										: parsedArray,
								);
							}}
						/>
					);
				case 'InputNumber':
					return (
						<Input
							error={error !== undefined}
							value={
								value === undefined || value === null ? '' : String(value)
							}
							spellCheck={false}
							onInputText={(rawValue) => {
								const isIncompleteNumber =
									rawValue === '' ||
									rawValue === '-' ||
									rawValue === '+' ||
									rawValue === '.' ||
									rawValue === '-.' ||
									rawValue === '+.' ||
									/^[+-]?\d+\.$/.test(rawValue);

								if (isIncompleteNumber) {
									setOptionValueProxy(path, rawValue);
									return;
								}

								const parsedNumber = Number(rawValue);
								setOptionValueProxy(
									path,
									Number.isNaN(parsedNumber) ? rawValue : parsedNumber,
								);
							}}
						/>
					);
				case 'InputTextarea':
					return (
						<Textarea
							autoResize
							error={error !== undefined}
							value={value ?? ''}
							placeholder={option.placeholder}
							spellCheck={option.spellCheck ?? false}
							onInputText={(nextValue) => {
								setOptionValueProxy(path, nextValue);
							}}
						/>
					);
				case 'InputText':
					return (
						<Input
							error={error !== undefined}
							value={value ?? ''}
							placeholder={option.placeholder}
							spellCheck={option.spellCheck ?? false}
							type={option.password ? 'password' : 'text'}
							onInputText={(nextValue) => {
								setOptionValueProxy(path, nextValue);
							}}
						/>
					);
				case 'InputTextWithSuggestions': {
					const datalistId = `options-datalist-${path ?? 'field'}`;
					const currentValue = value ?? '';
					const input = (
						<Input
							error={error !== undefined}
							value={currentValue}
							placeholder={option.placeholder}
							spellCheck={option.spellCheck ?? false}
							type={option.password ? 'password' : 'text'}
							list={datalistId}
							onInputText={(nextValue) => {
								setOptionValueProxy(path, nextValue);
							}}
						/>
					);
					const datalist = (
						<datalist id={datalistId}>
							{option.suggestions.map((suggestion) => (
								<option key={suggestion} value={suggestion} />
							))}
						</datalist>
					);

					const suggestionList =
						option.suggestions.length > 0 ? (
							<div className="flex flex-wrap gap-[6px] pt-[6px]">
								{option.suggestions.map((suggestion) => {
									const selected = suggestion === currentValue;
									return (
										<Button
											key={suggestion}
											size="s"
											view={selected ? 'action' : 'default'}
											onPress={() => {
												setOptionValueProxy(path, suggestion);
											}}
										>
											{suggestion}
										</Button>
									);
								})}
							</div>
						) : null;

					const controls =
						option.action === undefined ? (
							<>
								{input}
								{datalist}
							</>
						) : (
							<div className="flex items-center gap-[8px]">
								<div className="min-w-0 flex-1">{input}</div>
								{datalist}
								<Button
									view="default"
									onPress={option.action.action}
									disabled={
										option.action.disabled || option.action.pending
									}
								>
									{option.action.pending
										? `${option.action.text}…`
										: option.action.text}
								</Button>
							</div>
						);

					return (
						<div className="flex flex-col gap-[4px]">
							{controls}
							{suggestionList}
						</div>
					);
				}
				case 'SelectList': {
					const selectValue = value === null ? '' : value;
					return (
						<Select
							options={option.options}
							value={selectValue}
							onValueChange={(newValue) => {
								const next =
									path === 'fixedSourceLanguage' && newValue === ''
										? null
										: newValue;
								setOptionValueProxy(path, next);
							}}
						/>
					);
				}
			}
		},
		[setOptionValueProxy],
	);

	const renderTree = useCallback(
		(tree: OptionsGroup['groupContent'], globalLevel = 1) => {
			const modifiedConfigStorage = modifiedConfig === null ? {} : modifiedConfig;

			return tree.map((item, index) => {
				if (item === undefined) return undefined;

				if ('optionContent' in item) {
					const { title, description, path } = item;

					let configValue = undefined;
					let changed = false;

					if (path !== undefined) {
						if (path in modifiedConfigStorage) {
							configValue = modifiedConfigStorage[path];
							if (!deepEqual(configValue, getByPath(config, path))) {
								changed = true;
							}
						} else {
							configValue = getByPath(config, path);
						}
					}

					const error =
						path !== undefined && path in errors ? errors[path] : undefined;
					return (
						<OptionSection
							{...{ title, description, changed, error }}
							key={index}
						>
							{renderOption(item, configValue, error)}
						</OptionSection>
					);
				} else {
					const localLevel = (
						item.titleSize !== undefined
							? item.titleSize
							: globalLevel > 6
								? 6
								: globalLevel < 1
									? 1
									: globalLevel
					) as 1 | 2 | 3 | 4 | 5 | 6;

					return (
						<PageSection
							title={item.title}
							level={localLevel}
							key={index}
							className={globalLevel > 2 ? 'pl-[12px]' : 'pt-[4px]'}
						>
							<div className="flex flex-col gap-[12px]">
								{renderTree(
									item.groupContent,
									item.title !== undefined
										? localLevel + 1
										: localLevel,
								)}
							</div>
						</PageSection>
					);
				}
			});
		},
		[config, errors, modifiedConfig, renderOption],
	);

	return <>{renderTree(tree, 2)}</>;
};
