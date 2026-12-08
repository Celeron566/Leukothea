import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';

import {
	ITranslationHistoryEntryWithKey,
	TranslationHistoryFetcherOptions,
} from '../../../../app/Background/History/data';
import { DictionaryButton } from '../../../../components/controls/DictionaryButton/DictionaryButton';
import { LayoutFlow } from '../../../../components/layouts/LayoutFlow/LayoutFlow';
import { TranslationCard } from '../../../../components/layouts/TranslationCard/TranslationCard';
import { Alert } from '../../../../components/ui/Alert';
import { Button } from '../../../../components/ui/Button';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { Input } from '../../../../components/ui/Input';
import { Spinner } from '../../../../components/ui/Spinner';
import { useConcurrentTTS } from '../../../../lib/hooks/useConcurrentTTS';
import { useConfirm } from '../../../../lib/hooks/useConfirm';
import { useDebouncedInput } from '../../../../lib/hooks/useDebouncedInput';
import { useKeyboardModifiers } from '../../../../lib/hooks/useKeyboardModifiers';
import { buildLink, getLocalizedNode, getMessage } from '../../../../lib/language';
import {
	clearTranslationHistory,
	deleteTranslationHistoryEntry,
} from '../../../../messaging/client';

export type TranslationsHistoryFetcher = (
	options?: TranslationHistoryFetcherOptions,
) => void;

export type TranslationsHistoryProps = {
	translations: ITranslationHistoryEntryWithKey[];
	hasMoreTranslations: boolean;
	requestTranslations: TranslationsHistoryFetcher;
	isHistoryEnabled: boolean;
};

const TRANSLATIONS_PER_PAGE = 100;

export const TranslationsHistory: FC<TranslationsHistoryProps> = ({
	translations,
	hasMoreTranslations,
	requestTranslations,
	isHistoryEnabled,
}) => {
	const searchInput = useDebouncedInput('');
	const search = searchInput.debouncedValue;

	const scrollDataRef = useRef<{
		cursor: null | number;
	}>({
		cursor: null,
	});

	// Reset scroll cursor by change filters
	useEffect(() => {
		scrollDataRef.current.cursor = null;
	}, [search]);

	const updateTranslations = useCallback(() => {
		const { cursor } = scrollDataRef.current;

		requestTranslations({
			search,
			limit: TRANSLATIONS_PER_PAGE,
			limitFrom: cursor !== null ? cursor - 1 : undefined,
		});
	}, [requestTranslations, search]);

	const getMoreTranslations = useCallback(() => {
		const lastItemId =
			translations.length === 0 ? null : translations[translations.length - 1].key;
		scrollDataRef.current.cursor = lastItemId;

		updateTranslations();
	}, [translations, updateTranslations]);

	useEffect(() => {
		getMoreTranslations();
		// Call once to init component
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		updateTranslations();
	}, [updateTranslations]);

	const { toggleTTS, ttsPlayer, ttsState } = useConcurrentTTS();

	// Stop TTS by change translations
	useEffect(() => {
		const currentPlayedTTS = ttsState.current ? ttsState.current.id : null;

		if (
			translations.length === 0 ||
			(currentPlayedTTS &&
				!translations.find(({ key }) => key === currentPlayedTTS))
		) {
			ttsPlayer.stop();
		}
	}, [translations, ttsPlayer, ttsState]);

	const [checkedItems, setCheckedItems] = useState<Record<number, any>>({});

	// Remove checked items that no more exists
	useEffect(() => {
		const notExistItems = { ...checkedItems };

		translations.forEach(({ key }) => {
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

		// Not depends of checkedItems, required only `checkedItems` while `translations` change
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [translations]);

	const keyboardModifiers = useKeyboardModifiers();

	const lastCheckbox = useRef<null | number>(null);
	const toggleCheckbox = useCallback(
		(id: number) => {
			const isSelected = id in checkedItems;
			const isMultiSelect = keyboardModifiers.shift;

			const getTranslationsKeysRange = (a: number, b: number) => {
				const keys: number[] = [];

				let checkpoints = 0;
				for (const item of translations) {
					const isCheckpoint = item.key === a || item.key === b;
					if (isCheckpoint) {
						checkpoints++;
					}

					if (checkpoints === 0) continue;

					keys.push(item.key);

					const isFirstAndLast = item.key === a && item.key === b;
					if (checkpoints > 1 || isFirstAndLast) break;
				}

				return keys;
			};

			const newState = { ...checkedItems };

			const keysList =
				isMultiSelect && lastCheckbox.current
					? getTranslationsKeysRange(lastCheckbox.current, id)
					: [id];
			keysList.forEach((entryId) => {
				if (isSelected) {
					delete newState[entryId];
				} else {
					newState[entryId] = true;
				}
			});

			lastCheckbox.current = id;
			setCheckedItems(newState);
		},
		[checkedItems, keyboardModifiers, translations],
	);

	const selectedItemsNumber = Object.keys(checkedItems).length;
	const toggleSelectionAll = useCallback(() => {
		const selectedItems: Record<number, any> = {};

		const shouldSelectAll =
			selectedItemsNumber === 0 || selectedItemsNumber < translations.length;
		if (shouldSelectAll) {
			translations.forEach(({ key }) => {
				selectedItems[key] = true;
			});
		}

		setCheckedItems(selectedItems);
	}, [selectedItemsNumber, translations]);

	const requestConfirm = useConfirm();

	const deleteEntry = useCallback(
		(id: number) => {
			requestConfirm({
				message: getMessage('history_message_deleteEntryConfirmation'),
				onAccept: () => {
					deleteTranslationHistoryEntry(id).then(updateTranslations);
				},
			});
		},
		[requestConfirm, updateTranslations],
	);

	const deleteSelectedEntries = useCallback(() => {
		const selectedEntriesId = Object.keys(checkedItems).map(Number);
		if (selectedEntriesId.length === 0) return;

		const deleteSelected = () => {
			Promise.all(
				selectedEntriesId.map((id) => deleteTranslationHistoryEntry(id)),
			).finally(updateTranslations);
		};

		const checkedItemsNumber = String(Object.keys(checkedItems).length);
		requestConfirm({
			message: getMessage(
				'history_message_deleteSelectedEntriesConfirmation',
				checkedItemsNumber,
			),
			onAccept: deleteSelected,
		});
	}, [checkedItems, requestConfirm, updateTranslations]);

	const deleteAllEntries = useCallback(() => {
		requestConfirm({
			message: getMessage('history_message_clearHistoryConfirmation'),
			onAccept: () => {
				clearTranslationHistory().then(updateTranslations);
			},
		});
	}, [requestConfirm, updateTranslations]);

	let noEntriesMessage: string | null = null;
	if (translations.length === 0) {
		const isEmptyFilters = search === '';
		noEntriesMessage = isEmptyFilters
			? getMessage('history_message_noEntries')
			: getMessage('history_message_entriesNotFound');
	}

	const hasSelectedTranslations = selectedItemsNumber > 0;
	const isIndeterminateTranslationsSelection =
		hasSelectedTranslations &&
		translations.length !== 0 &&
		translations.length !== selectedItemsNumber;

	const listRef = useRef<HTMLDivElement>(null);
	const virtualizer = useWindowVirtualizer({
		count: hasMoreTranslations ? translations.length + 1 : translations.length,
		estimateSize: () => 180,
		overscan: 6,
		scrollMargin: listRef.current?.offsetTop ?? 0,
	});

	const virtualItems = virtualizer.getVirtualItems();
	const lastVirtualItem = virtualItems[virtualItems.length - 1];
	const requestedCursorRef = useRef<number | null>(null);

	useEffect(() => {
		requestedCursorRef.current = null;
	}, [search, translations.length]);

	useEffect(() => {
		if (!hasMoreTranslations || lastVirtualItem === undefined) return;
		if (lastVirtualItem.index < translations.length - 1) return;

		const lastKey =
			translations.length > 0 ? translations[translations.length - 1].key : null;
		if (lastKey === null || requestedCursorRef.current === lastKey) return;

		requestedCursorRef.current = lastKey;
		getMoreTranslations();
	}, [getMoreTranslations, hasMoreTranslations, lastVirtualItem, translations]);

	return (
		<LayoutFlow indent="xl">
			<div className="flex flex-col gap-[6px]">
				<div className="flex items-center gap-[10px]">
					<span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--selection-bg)] text-[var(--accent)]">
						<History className="h-[20px] w-[20px]" />
					</span>
					<h1 className="m-0 text-[22px] leading-[28px] font-bold text-[var(--fg)]">
						{getMessage('history_pageTitle')}
					</h1>
					{translations.length > 0 && (
						<span className="rounded-full bg-[var(--surface)] px-[10px] py-[2px] text-[12px] font-medium text-[var(--fg-muted)]">
							{translations.length}
						</span>
					)}
				</div>
				<p className="m-0 text-[13px] leading-[19px] text-[var(--fg-muted)]">
					{getMessage('popup_hub_history_description')}
				</p>
			</div>

			{!isHistoryEnabled && (
				<Alert variant="warning">
					{getLocalizedNode({
						messageName: 'history_notification_disabled',
						slots: {
							preferences: buildLink(`/options.html`),
						},
					})}
				</Alert>
			)}

			<Input
				hasClear
				placeholder={getMessage('history_searchPlaceholder')}
				value={searchInput.value}
				onInputText={searchInput.setValue}
				onClearClick={() => {
					searchInput.setValue('');
				}}
			/>

			<LayoutFlow direction="horizontal" indent="m">
				<Checkbox
					indeterminate={isIndeterminateTranslationsSelection}
					checked={hasSelectedTranslations}
					onCheckedChange={toggleSelectionAll}
					disabled={translations.length === 0}
					title={getMessage('history_controls_selectAll')}
				/>

				<Button
					view="default"
					onPress={deleteSelectedEntries}
					disabled={selectedItemsNumber === 0}
				>
					{getMessage('history_controls_deleteSelected')}
				</Button>

				<Button
					view="default"
					onPress={deleteAllEntries}
					disabled={translations.length === 0}
				>
					{getMessage('history_controls_clearHistory')}
				</Button>
			</LayoutFlow>

			{noEntriesMessage && (
				<div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] p-[24px] text-center text-[14px] text-[var(--fg-muted)]">
					<div className="flex flex-col items-center gap-[10px]">
						<span>{noEntriesMessage}</span>
						{search !== '' && (
							<Button
								view="action"
								onPress={() => {
									searchInput.setValue('');
								}}
							>
								{getMessage('dictionary_resetFilters')}
							</Button>
						)}
					</div>
				</div>
			)}

			<div ref={listRef} className="w-full">
				<div
					style={{
						height: `${virtualizer.getTotalSize()}px`,
						width: '100%',
						position: 'relative',
					}}
				>
					{virtualItems.map((virtualItem) => {
						const isLoaderRow = virtualItem.index >= translations.length;
						const entry = translations[virtualItem.index];

						return (
							<div
								key={isLoaderRow ? 'loader' : entry.key}
								data-index={virtualItem.index}
								ref={virtualizer.measureElement}
								style={{
									position: 'absolute',
									top: 0,
									left: 0,
									width: '100%',
									transform: `translateY(${
										virtualItem.start -
										virtualizer.options.scrollMargin
									}px)`,
								}}
								className="pb-[12px]"
							>
								{isLoaderRow ? (
									<div className="flex justify-center py-[16px]">
										<Spinner />
									</div>
								) : (
									<TranslationCard
										translation={entry.data.translation}
										timestamp={entry.data.timestamp}
										searchQuery={search}
										onPressTTS={(target) => {
											if (target === 'original') {
												toggleTTS(
													entry.key,
													entry.data.translation.from,
													entry.data.translation.originalText,
												);
											} else {
												toggleTTS(
													entry.key,
													entry.data.translation.to,
													entry.data.translation.translatedText,
												);
											}
										}}
										headStartSlot={
											<Checkbox
												checked={entry.key in checkedItems}
												onCheckedChange={() => {
													toggleCheckbox(entry.key);
												}}
												title={getMessage(
													'history_control_selectEntry',
												)}
											/>
										}
										controlPanelSlot={
											<>
												<DictionaryButton
													translation={entry.data.translation}
												/>
												<Button
													view="clear"
													size="s"
													onPress={() => {
														deleteEntry(entry.key);
													}}
													title={getMessage(
														'common_action_removeFromDictionary',
													)}
													iconOnly
												>
													<Trash2 className="h-[15px] w-[15px]" />
												</Button>
											</>
										}
									/>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</LayoutFlow>
	);
};
