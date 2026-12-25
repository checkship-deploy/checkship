'use client';

import type { Icon } from '@phosphor-icons/react';
import { useEffect, useRef, type ReactNode, type SubmitEvent } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { Button } from './button';
import { ButtonLink } from './button-link';
import { Notice } from './notice';

type SettingRowProps = {
	icon: Icon;
	label: string;
	/** What is saved now. */
	value: ReactNode;
	button?: string;
	/** It has a page of its own instead of fields. */
	href?: string;
	/** Where it belongs, when the same setting is on the page more than once. */
	place?: string;
	isDanger?: boolean;
	/** The most important button of the page. */
	isPrimary?: boolean;
	/** Its fields need more room. */
	isWide?: boolean;
	isOpen?: boolean;
	onOpen?: () => void;
	onClose?: () => void;
	/** Its fields. Without them the setting can't change. */
	children?: ReactNode;
};

/** One setting: what is saved, and a button that opens its fields in the same place. */
export function SettingRow({
	icon: Icon,
	label,
	value,
	button,
	href,
	place,
	isDanger,
	isPrimary,
	isWide,
	isOpen = false,
	onOpen,
	onClose,
	children
}: SettingRowProps) {
	const { change } = useTexts().common;
	const opener = useRef<HTMLButtonElement>(null);
	const fields = useRef<HTMLDivElement>(null);
	const wasOpen = useRef(false);

	useEffect(() => {
		// The button or the fields that had the focus are gone, and nothing else took it.
		if (wasOpen.current !== isOpen && document.activeElement === document.body) {
			const field = fields.current?.querySelector<HTMLElement>('input, textarea, select');
			(field ?? opener.current)?.focus();
		}
		wasOpen.current = isOpen;
	}, [isOpen]);

	const name = (
		<div className="grid min-w-0 flex-[1_1_14rem] grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-3">
			<Icon size={20} weight="duotone" aria-hidden="true" className="text-muted" />
			<h3 className="font-medium">{label}</h3>
			{!isOpen && (
				<div className="col-start-2 text-sm text-muted [overflow-wrap:anywhere]">{value}</div>
			)}
		</div>
	);

	if (isOpen) {
		return (
			<div
				ref={(row) => row?.scrollIntoView({ block: 'nearest' })}
				onKeyDown={(event) => event.key === 'Escape' && onClose?.()}
				className="grid gap-3 border-line py-3.5 not-first:border-t"
			>
				{name}
				<div
					ref={fields}
					className={cn('grid gap-5 pb-2 md:ml-8', isWide ? 'max-w-3xl' : 'max-w-lg')}
				>
					{children}
				</div>
			</div>
		);
	}
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-line py-3.5 not-first:border-t">
			{name}
			{href && (
				<ButtonLink
					href={href}
					size="compact"
					aria-label={`${button ?? change}: ${[label, place].filter(Boolean).join(', ')}`}
				>
					{button ?? change}
				</ButtonLink>
			)}
			{onOpen && (
				<Button
					ref={opener}
					size="compact"
					variant={isDanger ? 'danger' : isPrimary ? 'primary' : 'secondary'}
					aria-label={`${button ?? change}: ${label}`}
					onClick={onOpen}
				>
					{button ?? change}
				</Button>
			)}
		</div>
	);
}

type SettingFormProps = {
	onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
	onCancel: () => void;
	isBusy: boolean;
	problem?: string;
	/** What saving does. */
	note?: string;
	/** When it does more than save. */
	save?: string;
	children: ReactNode;
};

/** The fields of one setting, with Save and Cancel. */
export function SettingForm(props: SettingFormProps) {
	const { onSubmit, onCancel, isBusy, problem, note, save, children } = props;
	const { common, actions } = useTexts();
	return (
		<form noValidate onSubmit={onSubmit} className="grid gap-5">
			{problem && <Notice>{problem}</Notice>}
			{children}
			<div className="flex flex-wrap items-center gap-3">
				<Button
					type="submit"
					variant="primary"
					size="compact"
					isLoading={isBusy}
					loadingLabel={common.saving}
				>
					{save ?? common.save}
				</Button>
				<Button size="compact" onClick={() => !isBusy && onCancel()}>
					{actions.cancel}
				</Button>
				{note && <span className="text-sm text-muted">{note}</span>}
			</div>
		</form>
	);
}
