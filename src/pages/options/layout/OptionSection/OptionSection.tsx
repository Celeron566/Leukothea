import { FC, ReactNode } from 'react';

import { cn } from '../../../../lib/cn';

export interface OptionSectionProps {
	title?: string;
	description?: ReactNode;
	changed?: boolean;
	error?: string;
	children?: ReactNode;
}

export const OptionSection: FC<OptionSectionProps> = ({
	title,
	description,
	changed,
	children,
	error,
}) => (
	<div
		className={cn(
			'flex flex-col gap-[8px] rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] p-[14px] transition-colors',
			changed && 'border-l-[3px] border-l-[var(--accent)]',
			error !== undefined && 'border-[var(--danger)]',
		)}
	>
		{title !== undefined && (
			<div className="text-[14px] leading-[20px] font-medium text-[var(--fg)]">
				{title}
			</div>
		)}
		<div className="flex flex-col gap-[6px]">
			<div>{children}</div>

			{error !== undefined && (
				<div className="text-[12px] leading-[17px] text-[var(--danger)]">
					{error}
				</div>
			)}

			{description !== undefined && (
				<div className="text-[12px] leading-[18px] text-[var(--fg-muted)]">
					{description}
				</div>
			)}
		</div>
	</div>
);
