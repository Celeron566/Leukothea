import { FC } from 'react';
import { Loader2 } from 'lucide-react';

import { cn } from '../../lib/cn';

export interface SpinnerProps {
	className?: string;
	size?: 's' | 'm' | 'l';
}

const SPINNER_SIZES = {
	s: 'h-[16px] w-[16px]',
	m: 'h-[24px] w-[24px]',
	l: 'h-[32px] w-[32px]',
};

export const Spinner: FC<SpinnerProps> = ({ className, size = 'm' }) => (
	<Loader2
		className={cn(
			'animate-spin text-[var(--accent)]',
			SPINNER_SIZES[size],
			className,
		)}
		aria-hidden
	/>
);
