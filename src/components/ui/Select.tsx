import { FC } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Select as RadixSelect } from 'radix-ui';

import { cn } from '../../lib/cn';

import { usePortalContainer } from './PortalContainerContext';

const EMPTY_VALUE_SENTINEL = '__LEUKOTHEA_EMPTY_OPTION__';

const encodeOptionValue = (id: string) => (id === '' ? EMPTY_VALUE_SENTINEL : id);
const decodeOptionValue = (val: string) => (val === EMPTY_VALUE_SENTINEL ? '' : val);

export interface SelectOption {
	id: string;
	content: string;
}

export interface SelectProps {
	options: SelectOption[];
	value?: string;
	onValueChange?: (value: string) => void;
	setValue?: (value: string) => void;
	disabled?: boolean;
	placeholder?: string;
	size?: 's' | 'm';
	className?: string;
	contentClassName?: string;
}

export const Select: FC<SelectProps> = ({
	options,
	value,
	onValueChange,
	setValue,
	disabled = false,
	placeholder,
	size = 'm',
	className,
	contentClassName,
}) => {
	const portalContainer = usePortalContainer();
	const encodedValue = value !== undefined ? encodeOptionValue(value) : undefined;

	const handleChange = (raw: string) => {
		const decoded = decodeOptionValue(raw);
		onValueChange?.(decoded);
		setValue?.(decoded);
	};

	return (
		<RadixSelect.Root
			value={encodedValue}
			onValueChange={handleChange}
			disabled={disabled}
		>
			<RadixSelect.Trigger
				className={cn(
					'inline-flex max-w-full cursor-pointer items-center justify-between gap-[6px] rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-left text-[var(--fg)] transition-colors hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50',
					size === 's'
						? 'h-[28px] px-[8px] text-[12px] leading-[16px]'
						: 'h-[34px] px-[10px] text-[13px] leading-[18px]',
					className,
				)}
			>
				<RadixSelect.Value placeholder={placeholder} className="truncate" />
				<RadixSelect.Icon className="shrink-0 text-[var(--fg-muted)]">
					<ChevronDown className="h-[14px] w-[14px]" />
				</RadixSelect.Icon>
			</RadixSelect.Trigger>

			<RadixSelect.Portal container={portalContainer ?? undefined}>
				<RadixSelect.Content
					position="popper"
					sideOffset={4}
					className={cn(
						'z-[2147483647] max-h-[260px] min-w-[var(--radix-select-trigger-width)] max-w-[320px] overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--popup-bg)] text-[var(--fg)] shadow-[var(--popup-shadow)]',
						contentClassName,
					)}
				>
					<RadixSelect.Viewport className="leukothea-scroll max-h-[260px] overflow-y-auto p-[4px]">
						{options.map((option) => (
							<RadixSelect.Item
								key={encodeOptionValue(option.id)}
								value={encodeOptionValue(option.id)}
								className="relative flex cursor-pointer select-none items-center rounded-[5px] py-[6px] pl-[26px] pr-[10px] text-[13px] leading-[18px] text-[var(--fg)] outline-none data-[highlighted]:bg-[var(--surface)] data-[state=checked]:font-medium data-[state=checked]:text-[var(--accent)]"
							>
								<RadixSelect.ItemIndicator className="absolute left-[8px] inline-flex items-center justify-center">
									<Check className="h-[13px] w-[13px]" />
								</RadixSelect.ItemIndicator>
								<RadixSelect.ItemText>
									{option.content}
								</RadixSelect.ItemText>
							</RadixSelect.Item>
						))}
					</RadixSelect.Viewport>
				</RadixSelect.Content>
			</RadixSelect.Portal>
		</RadixSelect.Root>
	);
};
