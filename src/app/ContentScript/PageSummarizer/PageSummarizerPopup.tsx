import React, { FC, useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/Button';
import { Loader } from '../../../components/ui/Loader';
import { ThemeScope } from '../../../components/ui/PortalContainerContext';
import { getMessage } from '../../../lib/language';
import { SimpleMarkdown } from '../../../lib/simpleMarkdown/SimpleMarkdown';
import { ThemeMode } from '../../../lib/theme/themeMode';
import { getTranslatorProviderName } from '../../../lib/translators/getTranslatorProviderName';
import {
	getAvailableTranslators,
	getConfig,
	summarizePage,
} from '../../../messaging/client';

import { ExtractedPageContent } from './extractPageContent';

export interface PageSummarizerPopupProps {
	pageContent: ExtractedPageContent;
	requestId: number;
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

export const PageSummarizerPopup: FC<PageSummarizerPopupProps> = ({
	pageContent,
	requestId,
	themeMode,
	closeHandler,
	zIndex = 2147483647,
}) => {
	const [result, setResult] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [providerName, setProviderName] = useState<string | null>(null);

	const summaryContext = useRef(Symbol('ctx'));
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

	const runSummarize = useCallback((content: ExtractedPageContent) => {
		const trimmed = content.text.trim();
		if (trimmed.length === 0) {
			summaryContext.current = Symbol('ctx');
			setResult(null);
			setError(null);
			setIsLoading(false);
			return;
		}

		const ctx = (summaryContext.current = Symbol('ctx'));
		setIsLoading(true);
		setError(null);
		setResult(null);

		summarizePage({
			text: trimmed,
			title: content.title,
			url: content.url,
			truncated: content.truncated,
		})
			.then((res) => {
				if (ctx !== summaryContext.current) return;
				if (typeof res !== 'string' || res.trim().length === 0) {
					throw new Error(getMessage('message_unknownError'));
				}
				setResult(res);
				setError(null);
			})
			.catch((reason) => {
				if (ctx !== summaryContext.current) return;
				setResult(null);
				setError(formatError(reason));
			})
			.finally(() => {
				if (ctx !== summaryContext.current) return;
				setIsLoading(false);
			});
	}, []);

	useEffect(() => {
		runSummarize(pageContent);
	}, [pageContent, requestId, runSummarize]);

	const handleRetry = useCallback(() => {
		runSummarize(pageContent);
	}, [pageContent, runSummarize]);

	const hasEmptyPage = pageContent.text.trim().length === 0;

	return (
		<ThemeScope themeMode={themeMode} style={{ zIndex }} className="fixed inset-0">
			<div
				className="PageSummarizerPopup-Overlay fixed inset-0 flex items-center justify-center bg-black/45 p-[16px] backdrop-blur-[2px]"
				onMouseDown={handleOverlayMouseDown}
				onClick={handleOverlayClick}
			>
				<div
					className="PageSummarizerPopup-Card flex w-full max-w-[600px] flex-col gap-[12px] rounded-[14px] border border-[var(--popup-border)] bg-[var(--popup-bg)] p-[16px] text-[var(--fg)] shadow-[var(--popup-shadow)]"
					role="dialog"
					aria-modal="true"
					onClick={(evt) => evt.stopPropagation()}
					onMouseDown={resetOverlayMouseDown}
					onMouseUp={resetOverlayMouseDown}
				>
					<div className="flex items-start justify-between gap-[10px]">
						<div className="flex min-w-0 flex-col gap-[2px]">
							<span className="text-[15px] font-semibold text-[var(--fg)]">
								{getMessage('summarizePage_title')}
							</span>
							{pageContent.title && (
								<span
									className="truncate text-[12px] text-[var(--fg-muted)]"
									title={pageContent.title}
								>
									{pageContent.title}
								</span>
							)}
						</div>
					</div>

					<div className="leukothea-scroll max-h-[380px] min-h-[80px] overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-[12px]">
						{isLoading ? (
							<div className="flex flex-col items-center gap-[8px] py-[16px]">
								<Loader />
								<div className="text-[12px] text-[var(--fg-muted)]">
									{getMessage('summarizePage_loading')}
								</div>
							</div>
						) : hasEmptyPage ? (
							<div className="text-[13px] text-[var(--fg-muted)]">
								{getMessage('summarizePage_emptyPage')}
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
						) : null}
					</div>

					<div className="flex items-center justify-between gap-[10px]">
						<span className="text-[11px] text-[var(--fg-muted)]">
							{pageContent.truncated
								? `${getMessage('summarizePage_truncatedNote')} · ${getMessage('summarizePage_footerHint')}`
								: getMessage('summarizePage_footerHint')}
						</span>
						{providerName &&
							result !== null &&
							!isLoading &&
							error === null && (
								<span
									className="truncate text-[11px] text-[var(--fg-muted)]"
									title={providerName}
								>
									{getMessage('summarizePage_poweredBy', [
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
