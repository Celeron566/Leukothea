import { ButtonHTMLAttributes, FC, MouseEvent } from 'react';

import { cn } from '../../lib/cn';

export interface ButtonProps
	extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
	view?: 'default' | 'action' | 'clear' | 'danger';
	size?: 's' | 'm' | 'l';
	iconOnly?: boolean;
	width?: 'max';
	preventFocusOnPress?: boolean;
	onPress?: (event: MouseEvent<HTMLButtonElement>) => void;
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

const VIEW_STYLES: Record<NonNullable<ButtonProps['view']>, string> = {
	default:
		'border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] hover:bg-[var(--surface)]',
	action: 'border border-transparent bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]',
	clear: 'border border-transparent bg-transparent text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]',
	danger: 'border border-transparent bg-[var(--danger)] text-white hover:opacity-90',
};

const SIZE_STYLES: Record<NonNullable<ButtonProps['size']>, string> = {
	s: 'h-[28px] px-[8px] text-[12px] leading-[16px]',
	m: 'h-[32px] px-[12px] text-[13px] leading-[18px]',
	l: 'h-[38px] px-[16px] text-[14px] leading-[20px]',
};

const ICON_ONLY_SIZE_STYLES: Record<NonNullable<ButtonProps['size']>, string> = {
	s: 'h-[28px] w-[28px] p-0',
	m: 'h-[32px] w-[32px] p-0',
	l: 'h-[38px] w-[38px] p-0',
};

export const Button: FC<ButtonProps> = ({
	view = 'default',
	size = 'm',
	iconOnly = false,
	width,
	preventFocusOnPress = false,
	onPress,
	onClick,
	onMouseDown,
	className,
	type = 'button',
	children,
	...props
}) => {
	const handleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
		if (preventFocusOnPress) {
			event.preventDefault();
		}
		onMouseDown?.(event);
	};

	const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
		onPress?.(event);
		onClick?.(event);
	};

	return (
		<button
			type={type}
			onMouseDown={handleMouseDown}
			onClick={handleClick}
			className={cn(
				'inline-flex shrink-0 cursor-pointer items-center justify-center gap-[6px] rounded-[6px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-45',
				VIEW_STYLES[view],
				iconOnly ? ICON_ONLY_SIZE_STYLES[size] : SIZE_STYLES[size],
				width === 'max' && 'w-full',
				className,
			)}
			{...props}
		>
			{children}
		</button>
	);
};
