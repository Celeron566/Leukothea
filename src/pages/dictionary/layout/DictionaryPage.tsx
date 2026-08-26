import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Checkbox } from 'react-elegant-ui/esm/components/Checkbox/Checkbox.bundle/desktop';
import Papa from 'papaparse';
import { cn } from '@bem-react/classname';

import { LayoutFlow } from '../../../components/layouts/LayoutFlow/LayoutFlow';
import { Page } from '../../../components/layouts/Page/Page';
import { TranslationCard } from '../../../components/layouts/TranslationCard/TranslationCard';
import { Button } from '../../../components/primitives/Button/Button.bundle/desktop';
import { Icon } from '../../../components/primitives/Icon/Icon.bundle/desktop';
import { Textinput } from '../../../components/primitives/Textinput/Textinput.bundle/desktop';
import { ToastMessages } from '../../../components/primitives/ToastMessages/ToastMessages';
import { useToastMessages } from '../../../components/primitives/ToastMessages/useToastMessages';
import { isMobileBrowser } from '../../../lib/browser';
import { saveFile } from '../../../lib/files';
import { useConcurrentTTS } from '../../../lib/hooks/useConcurrentTTS';
import { useConfirm } from '../../../lib/hooks/useConfirm';
import { useDebouncedInput } from '../../../lib/hooks/useDebouncedInput';
import { useKeyboardModifiers } from '../../../lib/hooks/useKeyboardModifiers';
import { getMessage } from '../../../lib/language';
import { isTextsContainsSubstring } from '../../../lib/utils';
import { clearTranslations } from '../../../requests/backend/translations/clearTranslations';
import { ITranslationEntryWithKey } from '../../../requests/backend/translations/data';
import { deleteTranslation } from '../../../requests/backend/translations/deleteTranslation';
import { getTranslations } from '../../../requests/backend/translations/getTranslations';
import { ITranslation } from '../../../types/translation/Translation';

import './DictionaryPage.css';

export const cnDictionaryPage = cn('DictionaryPage');

// TODO: implement as option
export interface IDictionaryPageProps {
	confirmDelete?: boolean;
}

// TODO: improve styles

// Future
// TODO: listen updates and refresh data
// TODO: implement pagination

// Features
// TODO: implement edit entries
// TODO: add tab with translate history

/**
 * Represent favorite translates and translate history
 */
export const DictionaryPage: FC<IDictionaryPageProps> = ({ confirmDelete = true }) => {
	const { messages, addMessage, deleteMessage, haltMessages } = useToastMessages({
		hideDelay: 5000,
	});

	const [entries, setEntries] = useState<ITranslationEntryWithKey[] | null>(null);

	const updateData = useCallback(
		() =>
			getTranslations().then((entries) => {
				setEntries(entries);
			}),
		[],
	);

	// Init data
	useEffect(() => {
		updateData();

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	//
	// Selection & Bulk Actions
	//

	const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

	// Remove checked items that no longer exist
	useEffect(() => {
		if (entries === null) return;

		const notExistItems = { ...checkedItems };

		entries.forEach(({ key }) => {
			delete notExistItems[key];
		});

		const notExistsKeys = Object.keys(notExistItems);
		if (notExistsKeys.length > 0) {
			const fixedDictionary = { ...checkedItems };

			notExistsKeys.forEach((key) => {
				delete fixedDictionary[key as any];
			});

			setCheckedItems(fixedDictionary);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [entries]);

	const keyboardModifiers = useKeyboardModifiers();
	const lastCheckbox = useRef<null | number>(null);

	const toggleCheckbox = useCallback(
		(id: number) => {
			if (entries === null) return;
			const isSelected = id in checkedItems;
			const isMultiSelect = keyboardModifiers.shift;

			const getTranslationsKeysRange = (a: number, b: number) => {
				const keys: number[] = [];

				let checkpoints = 0;
				for (const item of entries) {
					const isCheckpoint = item.key === a || item.key === b;
					if (isCheckpoint) {
						checkpoints++;
					}

					// Skip if checkpoint still not found
					if (checkpoints === 0) continue;

					keys.push(item.key);

					const isFirstAndLast = item.key === a && item.key === b;
					if (checkpoints > 1 || isFirstAndLast) break;
				}

				return keys;
			};

			const newState = { ...checkedItems };

			const keysList =
				isMultiSelect && lastCheckbox.current !== null
					? getTranslationsKeysRange(lastCheckbox.current, id)
					: [id];

			keysList.forEach((keyId) => {
				if (isSelected) {
					delete newState[keyId];
				} else {
					newState[keyId] = true;
				}
			});

			lastCheckbox.current = id;
			setCheckedItems(newState);
		},
		[checkedItems, entries, keyboardModifiers],
	);

	const selectedItemsNumber = Object.keys(checkedItems).length;

	const toggleSelectionAll = useCallback(() => {
		if (entries === null) return;

		const selectedItems: Record<number, boolean> = {};
		const shouldSelectAll =
			selectedItemsNumber === 0 || selectedItemsNumber < entries.length;

		if (shouldSelectAll) {
			entries.forEach(({ key }) => {
				selectedItems[key] = true;
			});
		}

		setCheckedItems(selectedItems);
	}, [entries, selectedItemsNumber]);

	//
	// Confirmation & Deletion
	//

	const requestConfirm = useConfirm();

	const remove = useCallback(
		(entryKey: number) => {
			if (entries === null) return;

			// Always resolve by IDB key — filtered list indices must not be used
			const entry = entries.find(({ key }) => key === entryKey);
			if (entry === undefined) return;

			const translation = entry.data.translation;
			const proceedDelete = () => {
				deleteTranslation(entryKey).then(() => {
					setEntries((state) => {
						if (state === null) return state;
						return state.filter(({ key }) => key !== entryKey);
					});
				});
			};

			if (confirmDelete) {
				requestConfirm({
					message:
						getMessage('dictionary_deleteConfirmation') +
						'\n\n---\n\n' +
						translation.originalText +
						'\n\n---\n\n' +
						translation.translatedText,
					onAccept: proceedDelete,
				});
			} else {
				proceedDelete();
			}
		},
		[confirmDelete, entries, requestConfirm],
	);

	const deleteSelectedEntries = useCallback(() => {
		const selectedEntriesId = Object.keys(checkedItems).map(Number);
		if (selectedEntriesId.length === 0) return;

		const deleteSelected = () => {
			Promise.all(selectedEntriesId.map((id) => deleteTranslation(id))).finally(
				updateData,
			);
		};

		const checkedItemsNumber = String(Object.keys(checkedItems).length);
		requestConfirm({
			message: getMessage(
				'history_message_deleteSelectedEntriesConfirmation',
				checkedItemsNumber,
			),
			onAccept: deleteSelected,
		});
	}, [checkedItems, requestConfirm, updateData]);

	const removeAll = useCallback(() => {
		requestConfirm({
			message: getMessage('dictionary_deleteAll'),
			onAccept: () => {
				clearTranslations()
					.then(() => {
						setEntries(null);
						updateData();
						addMessage(
							getMessage('dictionary_message_deleteAll_success'),
							'info',
						);
					})
					.catch(() => {
						addMessage(getMessage('message_unknownError'), 'error');
					});
			},
		});
	}, [addMessage, requestConfirm, updateData]);

	const exportDictionary = useCallback(() => {
		const fields: (keyof ITranslation)[] = [
			'from',
			'to',
			'originalText',
			'translatedText',
		];
		const rows = (entries || []).map((entry) => {
			const translation = entry.data.translation;
			return fields.map((key) => translation[key]);
		});

		const csv = Papa.unparse([fields, ...rows]);

		const date = new Date().toLocaleDateString();
		saveFile(
			new Blob([csv], { type: 'text/csv' }),
			`leukothea_dictionary-${date}.csv`,
		);
	}, [entries]);

	//
	// TTS
	//

	const { toggleTTS, ttsPlayer, ttsState } = useConcurrentTTS();

	// Stop TTS by change entries
	useEffect(() => {
		const currentPlayedTTS = ttsState.current ? ttsState.current.id : null;

		// Stop for empty entries or when current played entry removed
		if (
			entries === null ||
			(currentPlayedTTS && !entries.find(({ key }) => key === currentPlayedTTS))
		) {
			ttsPlayer.stop();
		}
	}, [entries, ttsPlayer, ttsState]);

	//
	// Search & Render
	//

	const isMobile = useMemo(() => isMobileBrowser(), []);

	const searchInput = useDebouncedInput('');
	const search = searchInput.debouncedValue;

	const resetFilters = useCallback(() => {
		searchInput.setValue('');
	}, [searchInput]);

	const renderedEntries = useMemo(() => {
		if (entries === null) return;

		// Empty content
		if (entries.length === 0)
			return (
				<div className={cnDictionaryPage('NotFoundMessage')}>
					<div className={cnDictionaryPage('NotFoundMessageContent')}>
						{getMessage('dictionary_emptyDictionary')}
					</div>
				</div>
			);

		// Filter entries
		const filteredEntries =
			search.length === 0
				? entries
				: entries.filter((entry) => {
						const translation = entry.data.translation;

						// Match text
						return isTextsContainsSubstring(
							search,
							[translation.originalText, translation.translatedText],
							true,
						);
					});

		// Empty content
		if (filteredEntries.length === 0)
			return (
				<div className={cnDictionaryPage('NotFoundMessage')}>
					<div className={cnDictionaryPage('NotFoundMessageContent')}>
						{getMessage('dictionary_notFoundEntries') + ' '}
						<Button view="action" onPress={resetFilters}>
							{getMessage('dictionary_resetFilters')}
						</Button>
					</div>
				</div>
			);

		// Render entries
		return filteredEntries.map(({ data, key }) => {
			const { timestamp, translation } = data;
			return (
				<TranslationCard
					key={key}
					translation={translation}
					timestamp={timestamp}
					searchQuery={search}
					onPressTTS={(target) => {
						if (target === 'original') {
							toggleTTS(key, translation.from, translation.originalText);
						} else {
							toggleTTS(key, translation.to, translation.translatedText);
						}
					}}
					headStartSlot={
						<Checkbox
							checked={key in checkedItems}
							setChecked={() => {
								toggleCheckbox(key);
							}}
							title={getMessage('history_control_selectEntry')}
						/>
					}
					controlPanelSlot={
						<Button
							view="clear"
							size="s"
							onPress={() => remove(key)}
							title={getMessage('common_action_removeFromDictionary')}
							content="icon"
						>
							<Icon glyph="delete" scalable={false} />
						</Button>
					}
				/>
			);
		});
	}, [entries, search, resetFilters, checkedItems, toggleTTS, toggleCheckbox, remove]);

	const hasSelectedTranslations = selectedItemsNumber > 0;
	const isIndeterminateTranslationsSelection =
		hasSelectedTranslations &&
		entries !== null &&
		entries.length !== 0 &&
		entries.length !== selectedItemsNumber;

	return (
		<Page loading={entries === null}>
			<div className={cnDictionaryPage({ mobile: isMobile })}>
				<LayoutFlow indent="2xl">
					<div className={cnDictionaryPage('Header')}>
						<div className={cnDictionaryPage('TitleRow')}>
							<span className={cnDictionaryPage('IconBadge')}>
								<Icon glyph="dictionary" scalable={false} />
							</span>
							<h1 className={cnDictionaryPage('Title')}>
								{getMessage('dictionary_pageTitle')}
							</h1>
							{entries !== null && (
								<span className={cnDictionaryPage('Counter')}>
									{entries.length}
								</span>
							)}
						</div>
						<p className={cnDictionaryPage('Description')}>
							{getMessage('dictionary_description')}
						</p>
					</div>

					<Textinput
						placeholder={getMessage('dictionary_searchPlaceholder')}
						value={searchInput.value}
						onInputText={searchInput.setValue}
						className={cnDictionaryPage('SearchControl')}
						onClearClick={() => {
							searchInput.setValue('');
						}}
						hasClear
					/>

					<LayoutFlow indent="l" className={cnDictionaryPage('MainContainer')}>
						<div className={cnDictionaryPage('ActionBar')}>
							<LayoutFlow indent="m" direction="horizontal">
								<Checkbox
									indeterminate={isIndeterminateTranslationsSelection}
									checked={hasSelectedTranslations}
									setChecked={toggleSelectionAll}
									disabled={entries === null || entries.length === 0}
									title={getMessage('history_controls_selectAll')}
								/>

								<Button
									view="default"
									onPress={deleteSelectedEntries}
									disabled={selectedItemsNumber === 0}
								>
									{getMessage('history_controls_deleteSelected')}
								</Button>

								{!isMobile && (
									<Button
										view="default"
										onPress={exportDictionary}
										disabled={
											entries === null || entries.length === 0
										}
									>
										{getMessage('dictionary_button_export')}
									</Button>
								)}
								<Button
									view="default"
									onPress={removeAll}
									disabled={entries === null || entries.length === 0}
								>
									{getMessage('dictionary_button_removeAll')}
								</Button>
							</LayoutFlow>
						</div>

						<div className={cnDictionaryPage('Entries')}>
							{renderedEntries}
						</div>
					</LayoutFlow>
				</LayoutFlow>
			</div>

			<ToastMessages
				messages={messages}
				haltMessages={haltMessages}
				deleteMessage={deleteMessage}
			/>
		</Page>
	);
};
