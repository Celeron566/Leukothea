import { FC, ReactNode } from 'react';
import { Info } from 'lucide-react';

import { cn } from '../../lib/cn';

export interface AlertProps {
	variant?: 'info' | 'warning' | 'error';
	className?: string;
	children?: ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<AlertProps['variant']>, string> = {
	info: 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]',
	warning: 'border-amber-500/35 bg-amber-500/10 text-[var(--fg)]',
	error: 'border-[var(--danger)]/35 bg-[var(--danger)]/10 text-[var(--fg)]',
};

export const Alert: FC<AlertProps> = ({ variant = 'info', className, children }) => (
	<div
		role="status"
		className={cn(
			'flex items-start gap-[10px] rounded-[8px] border px-[14px] py-[10px] text-[13px] leading-[19px]',
			VARIANT_CLASSES[variant],
			className,
		)}
	>
		<Info className="mt-[2px] h-[16px] w-[16px] shrink-0 text-[var(--accent)]" />
		<div className="min-w-0 flex-1">{children}</div>
	</div>
);
