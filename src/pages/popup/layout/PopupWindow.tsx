import { FC, ReactNode, useEffect, useMemo, useRef } from 'react';

import { isMobileBrowser } from '../../../lib/browser';
import { cn } from '../../../lib/cn';
import { getMessage } from '../../../lib/language';
import { XResizeObserver } from '../../../lib/XResizeObserver';
import LogoElement from '../../../res/logo-icon.svg';

/** Shared by selection translator UI (not used by the static popup entrance). */
export type TranslatorFeatures = {
	supportedLanguages: string[];
	isSupportAutodetect: boolean;
};

export interface PopupWindowProps {
	rootElement: HTMLElement;
	error?: ReactNode;
	children?: ReactNode;
	minWidth?: number;
}

/**
 * Popup chrome: logo header + body. No async bootstrap — body is static.
 */
export const PopupWindow: FC<PopupWindowProps> = ({
	error,
	children,
	rootElement,
	minWidth,
}) => {
	const resizeObserver = useRef<XResizeObserver | undefined>(undefined);
	useEffect(() => {
		if (isMobileBrowser()) return;

		resizeObserver.current = new XResizeObserver({
			sizeGetter: (node: Element) => ({
				height: node.scrollHeight,
				width: node.scrollWidth,
			}),
		});

		const doc = document.body;
		const wrap = rootElement;

		let lastMaxWidth = 0;
		resizeObserver.current.addHandler(wrap, () => {
			const currentWidth = wrap.scrollWidth;

			doc.style.width = '';
			const resetWidth = wrap.scrollWidth;

			lastMaxWidth = Math.max(lastMaxWidth, currentWidth, resetWidth);
			doc.style.width = `${lastMaxWidth}px`;
		});

		return () => {
			resizeObserver.current?.purgeHandlers(rootElement);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const isMobile = useMemo(() => isMobileBrowser(), []);

	const content: ReactNode =
		error !== undefined ? (
			<div className="whitespace-pre-wrap p-[16px] text-[13px] text-[var(--danger)]">
				{error}
			</div>
		) : (
			<div className="p-[14px]">{children}</div>
		);

	const contentStyle = useMemo(
		() => ({ minWidth: minWidth !== undefined ? `${minWidth}px` : undefined }),
		[minWidth],
	);

	return (
		<div className={cn('bg-[var(--bg)] text-[var(--fg)]', isMobile && 'w-full')}>
			<div className="flex items-center gap-[10px] border-b border-[var(--border)] bg-[var(--surface)] px-[14px] py-[10px]">
				<div className="h-[22px] w-[22px] shrink-0 [&>svg]:h-full [&>svg]:w-full">
					<LogoElement />
				</div>
				<h1 className="m-0 text-[15px] leading-[20px] font-semibold text-[var(--fg)]">
					{getMessage('popup_hub_title')}
				</h1>
			</div>
			<div style={contentStyle}>{content}</div>
		</div>
	);
};
