import { ChangeEvent, FC, Ref, TextareaHTMLAttributes } from 'react';

import { cn } from '../../lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
	ref?: Ref<HTMLTextAreaElement>;
	onInputText?: (value: string) => void;
	error?: boolean;
	autoResize?: boolean;
}

export const Textarea: FC<TextareaProps> = ({
	ref,
	onChange,
	onInputText,
	error = false,
	autoResize = false,
	className,
	...props
}) => {
	const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
		onChange?.(event);
		onInputText?.(event.target.value);
	};

	return (
		<textarea
			ref={ref}
			onChange={handleChange}
			className={cn(
				'min-h-[72px] w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] px-[10px] py-[8px] font-sans text-[13px] leading-[18px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-visible:border-[var(--accent)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
				autoResize && 'field-sizing-content',
				error && 'border-[var(--danger)] focus-visible:border-[var(--danger)]',
				className,
			)}
			{...props}
		/>
	);
};
