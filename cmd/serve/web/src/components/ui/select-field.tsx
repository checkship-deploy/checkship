import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { FIELD, FieldFrame, aboutField } from './text-field';

type SelectProps<Value extends string> = {
	id: string;
	label: string;
	options: readonly (readonly [value: Value, label: string])[];
	value: Value;
	onChange: (value: Value) => void;
	className?: string;
};

/** The menu of the browser itself, for a choice whose options say what it is. */
export const Select = <Value extends string>({
	label,
	className,
	...props
}: SelectProps<Value>) => <Menu {...props} aria-label={label} className={className} />;

type SelectFieldProps<Value extends string> = Omit<SelectProps<Value>, 'className'> & {
	problem?: string;
	hint?: ReactNode;
};

/** The same in a form, with its label above it. */
export const SelectField = <Value extends string>({
	id,
	label,
	problem,
	hint,
	...props
}: SelectFieldProps<Value>) => (
	<FieldFrame {...{ id, label, problem, hint }}>
		<Menu {...props} {...aboutField(id, problem, hint)} />
	</FieldFrame>
);

function Menu<Value extends string>({
	options,
	value,
	onChange,
	className,
	...props
}: Omit<SelectProps<Value>, 'label'> & { 'aria-label'?: string }) {
	return (
		<span className={cn('relative block', className)}>
			<select
				{...props}
				value={value}
				onChange={(event) => onChange(event.target.value as Value)}
				className={cn(FIELD, 'h-11 appearance-none truncate pr-9 pl-3')}
			>
				{options.map(([value, label]) => (
					<option key={value} value={value} className="bg-background text-foreground">
						{label}
					</option>
				))}
			</select>
			<CaretDownIcon
				size={16}
				aria-hidden="true"
				className="pointer-events-none absolute top-3.5 right-3 text-muted"
			/>
		</span>
	);
}
