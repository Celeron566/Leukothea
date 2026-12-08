import { FC, ReactNode, useMemo } from 'react';

import { cn } from '../../../lib/cn';

export interface ILayoutFlowProps {
	direction?: 'horizontal' | 'vertical';
	indent?: 's' | 'm' | 'l' | 'xl' | '2xl';
	className?: string;
	children?: ReactNode | ReactNode[];
}

const GAP_BY_INDENT: Record<NonNullable<ILayoutFlowProps['indent']>, string> = {
	s: 'gap-[4px]',
	m: 'gap-[8px]',
	l: 'gap-[16px]',
	xl: 'gap-[20px]',
	'2xl': 'gap-[24px]',
};

/**
 * Layout component to arrange children along an axis with consistent spacing
 */
export const LayoutFlow: FC<ILayoutFlowProps> = ({
	direction = 'vertical',
	indent,
	className,
	children,
}) => {
	const items = useMemo(() => {
		const list = Array.isArray(children) ? children : [children];
		return list.filter(Boolean);
	}, [children]);

	return (
		<div
			className={cn(
				'flex',
				direction === 'horizontal'
					? 'flex-row flex-wrap items-center'
					: 'flex-col',
				indent !== undefined && GAP_BY_INDENT[indent],
				className,
			)}
		>
			{items.map((item, idx) => (
				<div key={idx} className="min-w-0">
					{item}
				</div>
			))}
		</div>
	);
};
