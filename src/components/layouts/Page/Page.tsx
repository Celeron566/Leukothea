import { FC, ReactNode } from 'react';

import { cn } from '../../../lib/cn';
import { Loader } from '../../ui/Loader';

export interface IPageProps {
	loading?: boolean;
	renderWhileLoading?: boolean;
	children?: ReactNode;
}

/**
 * Standalone extension page shell
 */
export const Page: FC<IPageProps> = ({
	children,
	loading,
	renderWhileLoading = false,
}) => {
	return (
		<div className="relative min-h-screen bg-[var(--bg)] text-[var(--fg)]">
			{loading && (
				<div className="fixed inset-0 z-10 flex items-center justify-center bg-[var(--bg)]">
					<Loader />
				</div>
			)}

			{!loading || renderWhileLoading ? (
				<div className={cn(loading && 'hidden')}>{children}</div>
			) : null}
		</div>
	);
};
