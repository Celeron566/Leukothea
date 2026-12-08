import { FC, ReactNode } from 'react';

import { cn } from '../../../../lib/cn';

export interface PageSectionProps {
	title?: string;
	level?: 1 | 2 | 3 | 4 | 5 | 6;
	className?: string;
	children?: ReactNode;
}

const TITLE_CLASSES: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
	1: 'text-[22px] leading-[28px] font-bold',
	2: 'text-[17px] leading-[22px] font-semibold',
	3: 'text-[15px] leading-[20px] font-semibold',
	4: 'text-[14px] leading-[20px] font-semibold',
	5: 'text-[13px] leading-[18px] font-semibold',
	6: 'text-[12px] leading-[16px] font-semibold',
};

export const PageSection: FC<PageSectionProps> = ({
	title,
	level = 2,
	className,
	children,
}) => {
	const HeadElement = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const)[level - 1];

	return (
		<section className={cn('flex flex-col gap-[12px]', className)}>
			{title !== undefined && (
				<HeadElement
					className={cn(
						'm-0 border-b border-[var(--border)] pb-[6px] text-[var(--fg)]',
						TITLE_CLASSES[level],
					)}
				>
					{title}
				</HeadElement>
			)}
			<div className="flex flex-col gap-[14px]">{children}</div>
		</section>
	);
};
