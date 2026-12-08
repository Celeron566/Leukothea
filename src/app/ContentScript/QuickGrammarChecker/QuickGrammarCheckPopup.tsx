import React, { FC, useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/Button';
import { Loader } from '../../../components/ui/Loader';
import { ThemeScope } from '../../../components/ui/PortalContainerContext';
import { getMessage } from '../../../lib/language';
import { replaceLatexArrows } from '../../../lib/simpleMarkdown/parseSimpleMarkdown';
import { SimpleMarkdown } from '../../../lib/simpleMarkdown/SimpleMarkdown';
import { ThemeMode } from '../../../lib/theme/themeMode';
import { getTranslatorProviderName } from '../../../lib/translators/getTranslatorProviderName';
import {
	checkGrammar,
	getAvailableTranslators,
	getConfig,
} from '../../../messaging/client';

export interface QuickGrammarCheckPopupProps {
	initialText?: string;
	themeMode: ThemeMode;
	closeHandler: () => void;
	zIndex?: number;
}

const formatError = (reason: unknown): string => {
	if (typeof reason === 'string' && reason.trim().length > 0) return reason;
	if (reason instanceof Error && reason.message.trim().length > 0)
		return reason.message;
	return getMessage('message_unknownError');
};

const isTriggerHotkey = (evt: React.KeyboardEvent | KeyboardEvent) =>
	evt.code === 'KeyC' &&
	evt.altKey &&
	!evt.ctrlKey &&
	!evt.shiftKey &&
	!evt.metaKey &&
	!evt.repeat;

export const extractCorrectedText = (markdown: string): string => {
	const normalized = replaceLatexArrows(markdown);
	const trimmed = normalized.trim();
	const match =
		/\*\*Corrected text:\*\*\s*\n([\s\S]*?)(?=\n\s*\*\*Corrections:\*\*|$)/i.exec(
			trimmed,
		);
	if (match && match[1]) {
		const extracted = match[1].trim();
		if (extracted.length > 0) return extracted;
	}
	return trimmed;
};

export const QuickGrammarCheckPopup: FC<QuickGrammarCheckPopupProps> = ({
	initialText = '',
	themeMode,
	closeHandler,
	zIndex = 2147483647,
}) => {
	const [input, setInput] = useState(initialText);
	const [result, setResult] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [copied, setCopied] = useState(false);
	const [providerName, setProviderName] = useState<string | null>(null);

	const inputRef = useRef<HTMLTextAreaElement>(null);
	const checkContext = useRef(Symbol('ctx'));
	const timerRef = useRef<number | null>(null);
	const copiedTimerRef = useRef<number | null>(null);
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
		if (inputRef.current !== null) {
			inputRef.current.focus();
			const len = inputRef.current.value.length;
			inputRef.current.setSelectionRange(len, len);
		}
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

	// Cancel Alt+C on the focused control so "ç" (on macOS/Linux) or "C" is not typed into the textarea.
	const handleHotkeys = useCallback((evt: React.KeyboardEvent) => {
		if (!isTriggerHotkey(evt)) return;
		evt.preventDefault();
		evt.stopPropagation();
	}, []);

	useEffect(() => {
		const el = inputRef.current;
		if (el === null) return;
		const onKeyDown = (evt: KeyboardEvent) => {
			if (!isTriggerHotkey(evt)) return;
			evt.preventDefault();
			evt.stopPropagation();
		};
		el.addEventListener('keydown', onKeyDown);
		return () => el.removeEventListener('keydown', onKeyDown);
	}, []);

	useEffect(() => {
		return () => {
			if (timerRef.current !== null) window.clearTimeout(timerRef.current);
			if (copiedTimerRef.current !== null)
				window.clearTimeout(copiedTimerRef.current);
		};
	}, []);

	const doCheck = useCallback((text: string) => {
		const trimmed = text.trim();
		if (trimmed.length === 0) {
			setResult(null);
			setError(null);
			setIsLoading(false);
			return;
		}

		const ctx = (checkContext.current = Symbol('ctx'));
		setIsLoading(true);
		setError(null);
		setResult(null);

		checkGrammar(trimmed)
			.then((res) => {
				if (ctx !== checkContext.current) return;
				if (typeof res !== 'string')
					throw new Error(getMessage('message_unknownError'));
				setResult(res);
				setError(null);
			})
			.catch((reason) => {
				if (ctx !== checkContext.current) return;
				setResult(null);
				setError(formatError(reason));
			})
			.finally(() => {
				if (ctx !== checkContext.current) return;
				setIsLoading(false);
			});
	}, []);

	// Run initial check if initial text was passed
	const initialCheckedRef = useRef(false);
	useEffect(() => {
		if (initialCheckedRef.current) return;
		initialCheckedRef.current = true;
		if (initialText.trim().length > 0) {
			doCheck(initialText);
		}
	}, [doCheck, initialText]);

	const onChange = useCallback(
		(value: string) => {
			setInput(value);
			if (timerRef.current !== null) {
				window.clearTimeout(timerRef.current);
				timerRef.current = null;
			}
			if (value.trim().length === 0) {
				checkContext.current = Symbol('ctx');
				setIsLoading(false);
				setResult(null);
				setError(null);
				return;
			}
			timerRef.current = window.setTimeout(() => doCheck(value), 600);
		},
		[doCheck],
	);

	const handleRetry = useCallback(() => {
		doCheck(input);
	}, [doCheck, input]);

	const handleCopy = useCallback(() => {
		if (result === null) return;
		const textToCopy = extractCorrectedText(result);
		navigator.clipboard.writeText(textToCopy).then(() => {
			setCopied(true);
			if (copiedTimerRef.current !== null) {
				window.clearTimeout(copiedTimerRef.current);
			}
			copiedTimerRef.current = window.setTimeout(() => {
				setCopied(false);
				copiedTimerRef.current = null;
			}, 1500);
		});
	}, [result]);

	return (
		<ThemeScope themeMode={themeMode} style={{ zIndex }} className="fixed inset-0">
			<div
				className="QuickGrammarCheckPopup-Overlay fixed inset-0 flex items-center justify-center bg-black/45 p-[16px] backdrop-blur-[2px]"
				onMouseDown={handleOverlayMouseDown}
				onClick={handleOverlayClick}
			>
				<div
					className="flex w-full max-w-[560px] flex-col gap-[12px] rounded-[14px] border border-[var(--popup-border)] bg-[var(--popup-bg)] p-[16px] text-[var(--fg)] shadow-[var(--popup-shadow)]"
					role="dialog"
					aria-modal="true"
					onClick={(evt) => evt.stopPropagation()}
					onMouseDown={resetOverlayMouseDown}
					onMouseUp={resetOverlayMouseDown}
					onKeyDown={handleHotkeys}
				>
					<div className="flex items-center justify-between gap-[8px]">
						<span className="text-[14px] font-semibold text-[var(--fg)]">
							{getMessage('quickGrammarCheck_title')}
						</span>
						<div className="flex items-center gap-[6px]">
							{result !== null && !isLoading && error === null && (
								<Button
									view={copied ? 'default' : 'action'}
									size="s"
									onPress={handleCopy}
								>
									{copied
										? getMessage('quickGrammarCheck_copied')
										: getMessage('quickGrammarCheck_copy')}
								</Button>
							)}
						</div>
					</div>

					<textarea
						ref={inputRef}
						className="leukothea-scroll min-h-[84px] w-full resize-y rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] p-[10px] font-sans text-[13px] leading-[19px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none"
						placeholder={getMessage('quickGrammarCheck_placeholder')}
						value={input}
						onChange={(e) => onChange(e.target.value)}
						rows={3}
						spellCheck={false}
					/>

					<div className="leukothea-scroll max-h-[260px] min-h-[60px] overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-[10px]">
						{isLoading ? (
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
						) : result !== null ? (
							<div className="break-words text-[13px] leading-[19px] text-[var(--fg)]">
								<SimpleMarkdown text={result} />
							</div>
						) : (
							<div className="text-[13px] text-[var(--fg-muted)]">
								{getMessage('quickGrammarCheck_resultPlaceholder')}
							</div>
						)}
					</div>

					<div className="flex items-center justify-between gap-[10px]">
						<span className="text-[11px] text-[var(--fg-muted)]">
							{getMessage('quickGrammarCheck_footerHint')}
						</span>
						{providerName &&
							result !== null &&
							!isLoading &&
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
