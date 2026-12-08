import { FC, ReactNode } from 'react';
import { Check, Minus } from 'lucide-react';
import { Checkbox as RadixCheckbox } from 'radix-ui';

import { cn } from '../../lib/cn';

export interface CheckboxProps {
	checked?: boolean;
	indeterminate?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	setChecked?: (checked: boolean) => void;
	disabled?: boolean;
	label?: ReactNode;
	title?: string;
	className?: string;
	id?: string;
}

export const Checkbox: FC<CheckboxProps> = ({
	checked = false,
	indeterminate = false,
	onCheckedChange,
	setChecked,
	disabled = false,
	label,
	title,
	className,
	id,
}) => {
	const rootValue: RadixCheckbox.CheckedState = indeterminate
		? 'indeterminate'
		: checked;

	const handleChange = (state: RadixCheckbox.CheckedState) => {
		const next = state === true;
		onCheckedChange?.(next);
		setChecked?.(next);
	};

	const control = (
		<RadixCheckbox.Root
			id={id}
			checked={rootValue}
			disabled={disabled}
			title={label === undefined ? title : undefined}
			aria-label={label === undefined ? title : undefined}
			onCheckedChange={handleChange}
			className={cn(
				'flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--border)] bg-[var(--surface-elevated)] text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:border-[var(--accent)] data-[state=checked]:bg-[var(--accent)] data-[state=indeterminate]:border-[var(--accent)] data-[state=indeterminate]:bg-[var(--accent)]',
				label === undefined ? className : undefined,
			)}
		>
			<RadixCheckbox.Indicator className="flex items-center justify-center">
				{indeterminate ? (
					<Minus className="h-[12px] w-[12px] stroke-[2.5]" />
				) : (
					<Check className="h-[12px] w-[12px] stroke-[2.5]" />
				)}
			</RadixCheckbox.Indicator>
		</RadixCheckbox.Root>
	);

	if (label === undefined) {
		return control;
	}

	return (
		<label
			title={title}
			className={cn(
				'inline-flex cursor-pointer items-center gap-[8px] select-none text-[14px] leading-[20px] text-[var(--fg)]',
				disabled && 'cursor-not-allowed opacity-50',
				className,
			)}
		>
			{control}
			<span>{label}</span>
		</label>
	);
};
