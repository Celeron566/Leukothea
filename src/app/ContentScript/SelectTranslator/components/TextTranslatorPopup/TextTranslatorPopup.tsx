import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Placement } from '@floating-ui/dom';

import { Dialog } from '../../../../../components/ui/Dialog';
import { FloatingPopup } from '../../../../../components/ui/FloatingPopup';
import { ThemeScope } from '../../../../../components/ui/PortalContainerContext';
import { isMobileBrowser } from '../../../../../lib/browser';
import { cn } from '../../../../../lib/cn';
import { getMessage } from '../../../../../lib/language';
import { ThemeMode } from '../../../../../lib/theme/themeMode';
import TranslateButtonIcon from '../../../../../res/translate-button.svg';

import {
	TextTranslator,
	TextTranslatorComponentProps,
} from './TextTranslator/TextTranslator';
import { fixPosToPreventOverflow } from './TextTranslatorPopup.utils/fixPosToPreventOverflow';
import { AnchorRect } from './TextTranslatorPopup.utils/getSelectionAnchorRect';

export interface TextTranslatorPopupProps
	extends Omit<TextTranslatorComponentProps, 'updatePopup'> {
	anchor: AnchorRect;
	timeoutForHideButton?: number;
	zIndex?: number;
	quickTranslate?: boolean;
	focusOnTranslateButton?: boolean;
	opacity?: number;
	themeMode?: ThemeMode;
	closeHandler: () => void;
	onTranslateEngage?: () => void;
	pageTitle?: string;
}

// Prefer above/below the selection, similar to Google Translate.
const SELECTION_POPUP_DIRECTIONS: Placement[] = [
	'top-start',
	'top-end',
	'bottom',
	'bottom-start',
	'bottom-end',
	'right',
	'left',
];

export const TextTranslatorPopup: FC<TextTranslatorPopupProps> = ({
	anchor,
	zIndex,
	timeoutForHideButton,
	quickTranslate = false,
	focusOnTranslateButton = false,
	opacity = 0.95,
	themeMode = 'auto',
	closeHandler,
	onTranslateEngage,
	...props
}) => {
	const [translating, setTranslating] = useState(quickTranslate);
	const isMobile = useMemo(() => isMobileBrowser(), []);

	const isUnmount = useRef(false);
	const autoCloseTimeout = useRef<number | null>(null);
	const isOpeningOrTranslatingRef = useRef(quickTranslate);

	const toggleAutoclose = useCallback(
		(enable: boolean) => {
			if (isMobile) return;

			const isEnabled = autoCloseTimeout.current !== null;

			if (enable === isEnabled) return;

			// Never re-arm auto-hide once the user has engaged the button / card.
			if (enable && isOpeningOrTranslatingRef.current) return;

			if (autoCloseTimeout.current !== null) {
				window.clearTimeout(autoCloseTimeout.current);
				autoCloseTimeout.current = null;
			}

			if (enable) {
				if (timeoutForHideButton !== undefined && timeoutForHideButton > 0) {
					autoCloseTimeout.current = window.setTimeout(() => {
						if (!isUnmount.current && !isOpeningOrTranslatingRef.current) {
							closeHandler();
						}
					}, timeoutForHideButton);
				}
			}
		},
		[closeHandler, isMobile, timeoutForHideButton],
	);

	const clickCloseGraceUntilRef = useRef(0);

	const markTranslateEngage = useCallback(() => {
		isOpeningOrTranslatingRef.current = true;
		clickCloseGraceUntilRef.current = Date.now() + (isMobile ? 1200 : 750);
		toggleAutoclose(false);
		onTranslateEngage?.();
	}, [isMobile, onTranslateEngage, toggleAutoclose]);

	const doTranslate = useCallback(() => {
		if (!translating) {
			markTranslateEngage();
			setTranslating(true);
		}
	}, [markTranslateEngage, translating]);

	useEffect(() => {
		if (!translating && !isMobile) {
			toggleAutoclose(true);
		} else {
			markTranslateEngage();
		}

		return () => {
			isUnmount.current = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isMobile]);

	useEffect(() => {
		if (translating) {
			toggleAutoclose(false);
		}
	}, [toggleAutoclose, translating]);

	const updateRef = useRef<(() => void) | null>(null);
	const updateHook = useCallback(() => {
		updateRef.current?.();
	}, []);

	const cursorRef = useRef<HTMLDivElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const translateButtonRef = useRef<HTMLDivElement>(null);

	// Closed-shadow document click listeners see event.target equal to the host;
	// filter false-positive outside clicks via composedPath + clickCloseGraceUntilRef.
	const handlePopupClose = useCallback(
		(event: KeyboardEvent | MouseEvent, source: 'esc' | 'click') => {
			if (source === 'click') {
				if (!translating) return;

				if (Date.now() < clickCloseGraceUntilRef.current) return;

				const path =
					typeof event.composedPath === 'function' ? event.composedPath() : [];
				const inner =
					containerRef.current ??
					translateButtonRef.current ??
					cursorRef.current;

				if (inner) {
					const root = inner.getRootNode();
					if (
						root instanceof ShadowRoot &&
						(event.target === root.host || path.includes(root.host))
					) {
						return;
					}
					if (
						path.includes(inner) ||
						(event.target instanceof Node &&
							(inner === event.target || inner.contains(event.target)))
					) {
						return;
					}
				} else if (path.length > 0) {
					for (const node of path) {
						if (
							node instanceof ShadowRoot ||
							(node instanceof Element && node.shadowRoot)
						) {
							return;
						}
					}
				}
			}
			closeHandler();
		},
		[closeHandler, translating],
	);

	const cursorStyle: React.CSSProperties = useMemo(() => {
		const { left, top, width, height } = fixPosToPreventOverflow(anchor);

		return {
			position: 'absolute',
			left: `${left}px`,
			top: `${top}px`,
			width: `${Math.max(width, 1)}px`,
			height: `${Math.max(height, 1)}px`,
			pointerEvents: 'none',
			visibility: 'hidden',
		};
	}, [anchor]);

	const focusTranslateButton = useCallback(() => {
		if (!translateButtonRef.current) return false;

		const btn = translateButtonRef.current;
		btn.focus();

		const focusAfterLoad = () => {
			btn.focus();
			btn.removeEventListener('load', focusAfterLoad);
		};

		btn.addEventListener('load', focusAfterLoad);

		return true;
	}, []);

	const focusRootContainer = useCallback(() => {
		if (!containerRef.current) return false;
		containerRef.current.focus();
		return true;
	}, []);

	const [isComponentLoaded, setIsComponentLoaded] = useState(false);
	useEffect(() => {
		requestAnimationFrame(() => {
			setIsComponentLoaded(true);
		});
	}, []);

	useEffect(() => {
		if (!isComponentLoaded) return;

		if (translating) {
			focusRootContainer();
		} else if (focusOnTranslateButton && !isMobile) {
			focusTranslateButton();
		}
	}, [
		isComponentLoaded,
		translating,
		focusOnTranslateButton,
		focusRootContainer,
		focusTranslateButton,
		isMobile,
	]);

	const clampedOpacity = Math.min(1, Math.max(0, opacity));

	const content = (
		<div
			tabIndex={0}
			ref={containerRef}
			style={translating ? { opacity: clampedOpacity } : undefined}
			className="focus:outline-none"
		>
			{translating ? (
				<TextTranslator {...props} updatePopup={updateHook} />
			) : (
				<div
					tabIndex={0}
					ref={translateButtonRef}
					className={cn(
						'cursor-pointer rounded-[6px] focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
						isMobile && 'touch-manipulation p-[8px] -m-[8px]',
					)}
					onKeyDown={(evt) => {
						if (evt.code === 'Enter' || evt.code === 'Space') {
							evt.preventDefault();
							doTranslate();
						}
					}}
					onPointerDown={markTranslateEngage}
					onClick={doTranslate}
					onMouseOver={() => {
						toggleAutoclose(false);
					}}
					onMouseLeave={() => {
						toggleAutoclose(true);
					}}
				>
					<TranslateButtonIcon
						className="block h-[26px] w-[24px] opacity-70 transition-opacity [image-rendering:crisp-edges] hover:opacity-[var(--text-translator-popup-button-opacity,0.95)]"
						style={
							{
								['--text-translator-popup-button-opacity' as string]:
									clampedOpacity,
							} as React.CSSProperties
						}
					/>
				</div>
			)}
		</div>
	);

	if (isMobile && translating) {
		return (
			<ThemeScope themeMode={themeMode}>
				<Dialog
					open
					zIndex={zIndex}
					onClose={closeHandler}
					contentClassName="border-0 bg-transparent p-0 shadow-none max-w-[calc(100vw-32px)]"
				>
					<div
						className="relative flex max-w-full flex-col"
						onClick={(e) => {
							e.stopPropagation();
						}}
					>
						<div className="flex justify-end px-[8px] py-[4px]">
							<button
								type="button"
								className="flex h-[32px] w-[32px] touch-manipulation cursor-pointer items-center justify-center rounded-full border-0 bg-black/45 p-0 text-white"
								aria-label={getMessage('common_close')}
								onClick={(e) => {
									e.stopPropagation();
									closeHandler();
								}}
								onPointerDown={(e) => {
									e.stopPropagation();
								}}
							>
								<X className="h-[16px] w-[16px]" />
							</button>
						</div>
						{content}
					</div>
				</Dialog>
			</ThemeScope>
		);
	}

	return (
		<ThemeScope themeMode={themeMode}>
			<div style={cursorStyle} ref={cursorRef} />

			<FloatingPopup
				anchorRef={cursorRef}
				open
				placement="top"
				fallbackPlacements={SELECTION_POPUP_DIRECTIONS}
				offsetPx={8}
				zIndex={zIndex}
				updatePositionRef={updateRef}
				onClose={handlePopupClose}
				className="pointer-events-auto"
			>
				{content}
			</FloatingPopup>
		</ThemeScope>
	);
};
