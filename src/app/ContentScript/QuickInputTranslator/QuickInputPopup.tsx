import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DictionaryButton } from '../../../components/controls/DictionaryButton/DictionaryButton';
import { Button } from '../../../components/ui/Button';
import { Loader } from '../../../components/ui/Loader';
import { ThemeScope } from '../../../components/ui/PortalContainerContext';
import { getLanguageNameByCode, getMessage } from '../../../lib/language';
import { SimpleMarkdown } from '../../../lib/simpleMarkdown/SimpleMarkdown';
import { ThemeMode } from '../../../lib/theme/themeMode';
import { getTranslatorProviderName } from '../../../lib/translators/getTranslatorProviderName';
import { getAvailableTranslators, getConfig, translate } from '../../../messaging/client';
import { ITranslation } from '../../../types/translation/Translation';

export interface QuickInputPopupProps {
	from: string;
	to: string | null;
	themeMode: ThemeMode;
	closeHandler: () => void;
	/** Alt+Q while open — must run with preventDefault on the focused control. */
	swapHandler?: () => void;
	zIndex?: number;
}

const formatError = (reason: unknown): string => {
	if (typeof reason === 'string' && reason.trim().length > 0) return reason;
	if (reason instanceof Error && reason.message.trim().length > 0)
		return reason.message;
	return getMessage('message_unknownError');
};

const isSwapHotkey = (evt: React.KeyboardEvent | KeyboardEvent) =>
	evt.code === 'KeyQ' &&
	evt.altKey &&
	!evt.ctrlKey &&
	!evt.shiftKey &&
	!evt.metaKey &&
	!evt.repeat;

export const QuickInputPopup: FC<QuickInputPopupProps> = ({
	from,
	to,
	themeMode,
	closeHandler,
	swapHandler,
	zIndex = 2147483647,
}) => {
	const [input, setInput] = useState('');
	const [translated, setTranslated] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isTranslating, setIsTranslating] = useState(false);
	const [providerName, setProviderName] = useState<string | null>(null);

	const inputRef = useRef<HTMLTextAreaElement>(null);
	const translateContext = useRef(Symbol('ctx'));
	const timerRef = useRef<number | null>(null);
	const isOverlayMouseDownRef = useRef(false);

	const handleOverlayMouseDown = useCallback((evt: React.MouseEvent) => {
		isOverlayMouseDownRef.current = evt.target === evt.currentTarget;
	}, []);

	const handleOverlayClick = useCallback(
		(evt: React.MouseEvent) => {
			const wasMouseDownOnOverlay = isOverlayMouseDownRef.current;
			isOverlayMouseDownRef.current = false;
			if (wasMouseDownOnOverlay && evt.target === evt.currentTarget) {
				closeHandler();
			}
		},
		[closeHandler],
	);

	const resetOverlayMouseDown = useCallback(() => {
		isOverlayMouseDownRef.current = false;
	}, []);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	useEffect(() => {
		let cancelled = false;
		Promise.all([getConfig(), getAvailableTranslators()])
			.then(([config, translators]) => {
				if (cancelled) return;
				setProviderName(getTranslatorProviderName(config, translators));
			})
			.catch(() => {
				// ignore
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		const onKey = (evt: KeyboardEvent) => {
			if (evt.key === 'Escape') {
				evt.stopPropagation();
				closeHandler();
			}
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [closeHandler]);

	// Cancel Alt+Q on the focused control so "œ" (on macOS) or "Q" is not typed into the textarea.
	// Document-level preventDefault is unreliable for closed-shadow inputs.
	const handleHotkeys = useCallback(
		(evt: React.KeyboardEvent) => {
			if (!isSwapHotkey(evt)) return;
			evt.preventDefault();
			evt.stopPropagation();
			swapHandler?.();
		},
		[swapHandler],
	);

	// Closed-shadow: only an in-tree preventDefault cancels character insertion.
	// Attach a native listener on the focused textarea (React synthetic alone is enough
	// in most cases; this keeps swap reliable if focus stays on the field).
	useEffect(() => {
		const el = inputRef.current;
		if (el === null) return;
		const onKeyDown = (evt: KeyboardEvent) => {
			if (!isSwapHotkey(evt)) return;
			evt.preventDefault();
			evt.stopPropagation();
			swapHandler?.();
		};
		el.addEventListener('keydown', onKeyDown);
		return () => el.removeEventListener('keydown', onKeyDown);
	}, [swapHandler]);

	useEffect(() => {
		return () => {
			if (timerRef.current !== null) window.clearTimeout(timerRef.current);
		};
	}, []);

	const doTranslate = useCallback(
		(text: string) => {
			const trimmed = text.trim();
			if (trimmed.length === 0) {
				setTranslated(null);
				setError(null);
				setIsTranslating(false);
				return;
			}
			if (to === null) return;
			if (from === to) {
				setError(getMessage('quickInput_sameLanguage'));
				setTranslated(null);
				setIsTranslating(false);
				return;
			}
			const ctx = (translateContext.current = Symbol('ctx'));
			setIsTranslating(true);
			setError(null);
			setTranslated(null);
			const pageTitle = (
				typeof document !== 'undefined' ? document.title : ''
			).trim();
			translate(trimmed, from, to, pageTitle)
				.then((result) => {
					if (ctx !== translateContext.current) return;
					if (typeof result !== 'string')
						throw new Error(getMessage('message_unknownError'));
					setTranslated(result);
					setError(null);
				})
				.catch((reason) => {
					if (ctx !== translateContext.current) return;
					setTranslated(null);
					setError(formatError(reason));
				})
				.finally(() => {
					if (ctx !== translateContext.current) return;
					setIsTranslating(false);
				});
		},
		[from, to],
	);

	const onChange = useCallback(
		(value: string) => {
			setInput(value);
			if (timerRef.current !== null) {
				window.clearTimeout(timerRef.current);
				timerRef.current = null;
			}
			if (value.trim().length === 0) {
				translateContext.current = Symbol('ctx');
				setIsTranslating(false);
				setTranslated(null);
				setError(null);
				return;
			}
			if (to === null || from === to) return;
			timerRef.current = window.setTimeout(() => doTranslate(value), 600);
		},
		[doTranslate, from, to],
	);

	// Re-translate when direction is swapped while text is already entered.
	const directionKey = `${from}:${to ?? ''}`;
	const lastDirectionKey = useRef(directionKey);
	useEffect(() => {
		if (lastDirectionKey.current === directionKey) return;
		lastDirectionKey.current = directionKey;
		if (timerRef.current !== null) {
			window.clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		if (input.trim().length === 0) {
			translateContext.current = Symbol('ctx');
			setTranslated(null);
			setError(null);
			setIsTranslating(false);
			return;
		}
		if (to === null || from === to) {
			translateContext.current = Symbol('ctx');
			setTranslated(null);
			setIsTranslating(false);
			if (from === to && to !== null) {
				setError(getMessage('quickInput_sameLanguage'));
			} else {
				setError(null);
			}
			return;
		}
		doTranslate(input);
	}, [directionKey, doTranslate, from, to, input]);

	const handleRetry = useCallback(() => {
		doTranslate(input);
	}, [doTranslate, input]);

	const fromName = useMemo(() => getLanguageNameByCode(from), [from]);
	const toName = useMemo(() => (to ? getLanguageNameByCode(to) : null), [to]);

	const dictionaryTranslation = useMemo((): ITranslation | null => {
		if (translated === null || to === null) return null;

		return {
			from,
			to,
			originalText: input.trim(),
			translatedText: translated.trim(),
		};
	}, [from, to, input, translated]);

	const isMissingTarget = to === null;
	const isSameLang = from === to && to !== null;

	return (
		<ThemeScope themeMode={themeMode} style={{ zIndex }} className="fixed inset-0">
			<div
				className="QuickInputPopup-Overlay fixed inset-0 flex items-center justify-center bg-black/45 p-[16px] backdrop-blur-[2px]"
				onMouseDown={handleOverlayMouseDown}
				onClick={handleOverlayClick}
			>
				<div
					className="flex w-full max-w-[540px] flex-col gap-[12px] rounded-[14px] border border-[var(--popup-border)] bg-[var(--popup-bg)] p-[16px] text-[var(--fg)] shadow-[var(--popup-shadow)]"
					role="dialog"
					aria-modal="true"
					onClick={(evt) => evt.stopPropagation()}
					onMouseDown={resetOverlayMouseDown}
					onMouseUp={resetOverlayMouseDown}
					onKeyDown={handleHotkeys}
				>
					<div className="flex items-center justify-between gap-[8px]">
						<span className="text-[14px] font-semibold text-[var(--fg)]">
							{getMessage('quickInput_title')}
						</span>
						<span className="rounded-[6px] bg-[var(--surface)] px-[8px] py-[2px] text-[12px] font-medium text-[var(--fg-muted)]">
							{fromName} → {toName ?? '—'}
						</span>
					</div>

					{isMissingTarget && (
						<div className="rounded-[6px] border border-amber-500/35 bg-amber-500/10 px-[10px] py-[8px] text-[12px] text-[var(--fg)]">
							{getMessage('quickInput_fixedNotSet')}
						</div>
					)}
					{isSameLang && (
						<div className="rounded-[6px] border border-amber-500/35 bg-amber-500/10 px-[10px] py-[8px] text-[12px] text-[var(--fg)]">
							{getMessage('quickInput_sameLanguage')}
						</div>
					)}

					<textarea
						ref={inputRef}
						className="leukothea-scroll min-h-[84px] w-full resize-y rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] p-[10px] font-sans text-[13px] leading-[19px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none"
						placeholder={getMessage('quickInput_placeholder', [fromName])}
						value={input}
						onChange={(e) => onChange(e.target.value)}
						rows={3}
						spellCheck={false}
					/>

					<div className="leukothea-scroll max-h-[240px] min-h-[54px] overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-[10px]">
						{isTranslating ? (
							<div className="flex justify-center py-[6px]">
								<Loader />
							</div>
						) : error !== null ? (
							<div className="flex flex-col items-start gap-[8px]">
								<div className="text-[13px] text-[var(--danger)]">
									{error}
								</div>
								<Button view="action" size="s" onPress={handleRetry}>
									{getMessage('common_retry')}
								</Button>
							</div>
						) : translated !== null ? (
							<div className="break-words text-[13px] leading-[19px] text-[var(--fg)]">
								<SimpleMarkdown text={translated} />
							</div>
						) : (
							<div className="text-[13px] text-[var(--fg-muted)]">
								{isMissingTarget
									? getMessage('quickInput_fixedNotSet')
									: getMessage('quickInput_resultPlaceholder')}
							</div>
						)}
					</div>

					<div className="flex items-center justify-between gap-[10px]">
						<div className="flex items-center gap-[8px]">
							{dictionaryTranslation !== null && (
								<DictionaryButton translation={dictionaryTranslation} />
							)}
							<span className="text-[11px] text-[var(--fg-muted)]">
								{getMessage('quickInput_footerHint')}
							</span>
						</div>
						{providerName &&
							translated !== null &&
							!isTranslating &&
							error === null && (
								<span
									className="truncate text-[11px] text-[var(--fg-muted)]"
									title={providerName}
								>
									{getMessage('inlineTranslator_translatedBy', [
										providerName,
									])}
								</span>
							)}
					</div>
				</div>
			</div>
		</ThemeScope>
	);
};
