import { ChangeEvent, FC, InputHTMLAttributes, Ref } from 'react';
import { X } from 'lucide-react';

import { cn } from '../../lib/cn';
import { getMessage } from '../../lib/language';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
	ref?: Ref<HTMLInputElement>;
	onInputText?: (value: string) => void;
	hasClear?: boolean;
	onClearClick?: () => void;
	error?: boolean;
	containerClassName?: string;
}

export const Input: FC<InputProps> = ({
	ref,
	value,
	onChange,
	onInputText,
	hasClear = false,
	onClearClick,
	error = false,
	className,
	containerClassName,
	disabled,
	...props
}) => {
	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		onChange?.(event);
		onInputText?.(event.target.value);
	};

	const showClear =
		hasClear && !disabled && typeof value === 'string' && value.length > 0;

	return (
		<div className={cn('relative flex w-full items-center', containerClassName)}>
			<input
				ref={ref}
				value={value}
				disabled={disabled}
				onChange={handleChange}
				className={cn(
					'h-[34px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] px-[10px] text-[13px] leading-[18px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-visible:border-[var(--accent)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
					error &&
						'border-[var(--danger)] focus-visible:border-[var(--danger)]',
					showClear && 'pr-[30px]',
					className,
				)}
				{...props}
			/>
			{showClear && (
				<button
					type="button"
					onClick={() => {
						onClearClick?.();
						onInputText?.('');
					}}
					aria-label={getMessage('common_close')}
					className="absolute right-[6px] flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--fg)]"
				>
					<X className="h-[14px] w-[14px]" />
				</button>
			)}
		</div>
	);
};
