import { FC, ReactNode } from 'react';

import { LayoutFlow } from '../LayoutFlow/LayoutFlow';

export const ModalLayout: FC<{
	title?: string | ReactNode;
	footer?: ReactNode | ReactNode[];
	children?: ReactNode;
}> = ({ title, footer, children }) => {
	return (
		<div className="p-[20px]">
			<LayoutFlow direction="vertical" indent="l">
				{typeof title === 'string' ? (
					<h2 className="m-0 text-[18px] leading-[24px] font-semibold text-[var(--fg)]">
						{title}
					</h2>
				) : (
					title
				)}

				<div>{children}</div>

				{footer && (
					<div className="flex justify-end pt-[4px]">
						<LayoutFlow direction="horizontal" indent="m">
							{footer}
						</LayoutFlow>
					</div>
				)}
			</LayoutFlow>
		</div>
	);
};
