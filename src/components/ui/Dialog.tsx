import { FC, ReactNode } from 'react';
import { Dialog as RadixDialog } from 'radix-ui';

import { cn } from '../../lib/cn';

import { usePortalContainer } from './PortalContainerContext';

export interface DialogProps {
	open: boolean;
	onOpenChange?: (open: boolean) => void;
	onClose?: () => void;
	zIndex?: number;
	contentClassName?: string;
	children: ReactNode;
}

export const Dialog: FC<DialogProps> = ({
	open,
	onOpenChange,
	onClose,
	zIndex,
	contentClassName,
	children,
}) => {
	const portalContainer = usePortalContainer();

	const handleOpenChange = (nextOpen: boolean) => {
		onOpenChange?.(nextOpen);
		if (!nextOpen) {
			onClose?.();
		}
	};

	const zStyle = zIndex !== undefined ? { zIndex } : undefined;

	return (
		<RadixDialog.Root open={open} onOpenChange={handleOpenChange}>
			<RadixDialog.Portal container={portalContainer ?? undefined}>
				<RadixDialog.Overlay
					style={zStyle}
					className="fixed inset-0 z-[2147483640] bg-black/45 backdrop-blur-[2px]"
				/>
				<RadixDialog.Content
					aria-describedby={undefined}
					style={zStyle}
					className={cn(
						'fixed top-1/2 left-1/2 z-[2147483641] max-h-[90vh] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-[12px] border border-[var(--popup-border)] bg-[var(--popup-bg)] text-[var(--fg)] shadow-[var(--popup-shadow)] focus:outline-none',
						contentClassName,
					)}
				>
					{children}
				</RadixDialog.Content>
			</RadixDialog.Portal>
		</RadixDialog.Root>
	);
};
