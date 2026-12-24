'use client';

import { EyeIcon, EyeSlashIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { IconButton } from './icon-button';

type TextFieldProps = Omit<ComponentProps<'input'>, 'className'> & {
	id: string;
	label: string;
	/** What to change, shown under the field. */
	problem?: string | false | null;
	/** Red without a text of its own, when the problem is explained elsewhere. */
	isInvalid?: boolean;
	hint?: ReactNode;
};

/** One line of text with its label. Below 16px, phones zoom in on a field that gets focus. */
export function TextField(props: TextFieldProps) {
	return <Field {...props} />;
}

/** The same for a password, with a button to read what was typed. */
export function PasswordField(props: Omit<TextFieldProps, 'type'>) {
	const text = useTexts().actions;
	const [isShown, setIsShown] = useState(false);
	return (
		<Field
			{...props}
			type={isShown ? 'text' : 'password'}
			autoCapitalize="none"
			autoCorrect="off"
			spellCheck={false}
			end={
				<IconButton
					label={text.showField(props.label)}
					tooltip={isShown ? text.hide : text.show}
					aria-pressed={isShown}
					icon={
						isShown ? (
							<EyeSlashIcon size={16} aria-hidden="true" />
						) : (
							<EyeIcon size={16} aria-hidden="true" />
						)
					}
					onClick={() => setIsShown(!isShown)}
					className="absolute top-1 right-1 pointer-coarse:top-0 pointer-coarse:right-0"
				/>
			}
		/>
	);
}

function Field({
	id,
	label,
	problem,
	isInvalid = false,
	hint,
	end,
	...props
}: TextFieldProps & { end?: ReactNode }) {
	const about = [problem && `${id}-problem`, hint && `${id}-hint`].filter(Boolean).join(' ');
	return (
		<div className="space-y-2">
			<label htmlFor={id} className="block font-medium">
				{label}
			</label>
			<div className="relative">
				<input
					{...props}
					id={id}
					aria-invalid={isInvalid || Boolean(problem)}
					aria-describedby={about || undefined}
					className={cn(
						'control-edge block h-11 w-full rounded-md border border-transparent bg-subtle px-3 outline-none transition-colors placeholder:text-muted focus:border-control aria-invalid:border-danger pointer-coarse:text-lg',
						end && 'pr-12'
					)}
				/>
				{end}
			</div>
			{problem && (
				<p id={`${id}-problem`} role="alert" className="flex gap-2 text-sm text-danger">
					<XCircleIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
					{problem}
				</p>
			)}
			{hint && (
				<div
					id={`${id}-hint`}
					className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted"
				>
					{hint}
				</div>
			)}
		</div>
	);
}
