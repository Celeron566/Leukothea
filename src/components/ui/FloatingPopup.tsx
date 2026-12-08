import {
	CSSProperties,
	FC,
	ReactNode,
	RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import {
	autoUpdate,
	computePosition,
	flip,
	offset,
	Placement,
	shift,
} from '@floating-ui/dom';

import { cn } from '../../lib/cn';

export interface FloatingPopupProps {
	anchorRef: RefObject<HTMLElement | null>;
	open: boolean;
	placement?: Placement;
	fallbackPlacements?: Placement[];
	offsetPx?: number;
	zIndex?: number;
	updatePositionRef?: RefObject<(() => void) | null>;
	onClose?: (event: KeyboardEvent | MouseEvent, source: 'esc' | 'click') => void;
	className?: string;
	style?: CSSProperties;
	children: ReactNode;
}

export const FloatingPopup: FC<FloatingPopupProps> = ({
	anchorRef,
	open,
	placement = 'top',
	fallbackPlacements = [
		'top-start',
		'top-end',
		'bottom',
		'bottom-start',
		'bottom-end',
		'right',
		'left',
	],
	offsetPx = 8,
	zIndex,
	updatePositionRef,
	onClose,
	className,
	style,
	children,
}) => {
	const floatingRef = useRef<HTMLDivElement | null>(null);
	const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);

	const updatePosition = useCallback(() => {
		const anchor = anchorRef.current;
		const floating = floatingRef.current;
		if (!anchor || !floating) return;

		void computePosition(anchor, floating, {
			strategy: 'absolute',
			placement,
			middleware: [
				offset(offsetPx),
				flip({ fallbackPlacements }),
				shift({ padding: 8 }),
			],
		}).then(({ x, y }) => {
			setCoords({ left: Math.round(x), top: Math.round(y) });
		});
	}, [anchorRef, fallbackPlacements, offsetPx, placement]);

	useLayoutEffect(() => {
		if (!open) return;
		if (updatePositionRef) {
			updatePositionRef.current = updatePosition;
		}
		updatePosition();

		const anchor = anchorRef.current;
		const floating = floatingRef.current;
		if (!anchor || !floating) return;

		return autoUpdate(anchor, floating, updatePosition);
	}, [anchorRef, open, updatePosition, updatePositionRef]);

	useEffect(() => {
		if (!open || !onClose) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' || event.key === 'Esc') {
				onClose(event, 'esc');
			}
		};

		const handleClick = (event: MouseEvent) => {
			onClose(event, 'click');
		};

		document.addEventListener('keydown', handleKeyDown);
		document.addEventListener('click', handleClick);
		return () => {
			document.removeEventListener('keydown', handleKeyDown);
			document.removeEventListener('click', handleClick);
		};
	}, [onClose, open]);

	if (!open) return null;

	return (
		<div
			ref={floatingRef}
			style={{
				position: 'absolute',
				left: coords ? `${coords.left}px` : '0px',
				top: coords ? `${coords.top}px` : '0px',
				visibility: coords ? 'visible' : 'hidden',
				zIndex,
				...style,
			}}
			className={cn(className)}
		>
			{children}
		</div>
	);
};
