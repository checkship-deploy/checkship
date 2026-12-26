'use client';

import { FileTextIcon, GlobeIcon, PathIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { buttonStyles } from '@/components/ui/button-styles';
import { Cards } from '@/components/ui/cards';
import { Rich } from '@/components/ui/rich';
import { aboutField, FIELD, FieldFrame, TextField } from '@/components/ui/text-field';
import { cn } from '@/lib/cn';
import type { Target } from '@/lib/queries';
import {
	connection,
	parseAddress,
	openedAt,
	readyMade,
	type Draft,
	type TargetField,
	type TargetProblem
} from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import type { Texts } from '@/lib/texts/en';
import type { Problems } from '@/lib/use-submit';

export const draftOf = (target?: Target): Draft => {
	const place = target && connection(target);
	return {
		kind: target && !place ? 'local' : 'ssh',
		host: place?.host ?? '',
		user: place?.user ?? 'docker',
		port: String(place?.port ?? 22),
		key: '',
		proxy: target && !target.url ? 'own' : 'checkship',
		url: target?.url ?? '',
		name: target?.name ?? ''
	};
};

/** The words for what is wrong. */
export const explained = (
	found: Partial<Record<TargetField, TargetProblem>>,
	words: Texts['targets']['problems']
) =>
	Object.fromEntries(
		Object.entries(found).map(([field, problem]) => [field, words[problem]])
	) as Problems<TargetField>;

export type FieldsProps = {
	draft: Draft;
	problems: Problems<TargetField>;
	isBusy: boolean;
	onChange: (changes: Partial<Draft>) => void;
};

export function UserAndPort({ draft, problems, isBusy, onChange }: FieldsProps) {
	const text = useTexts().targets;
	return (
		<div className="grid gap-5 @min-[30rem]:grid-cols-[2fr_1fr] @min-[30rem]:items-start">
			<TextField
				id="target-user"
				label={text.user}
				hint={text.userHint}
				autoComplete="off"
				autoCapitalize="none"
				spellCheck={false}
				value={draft.user}
				readOnly={isBusy}
				problem={problems.user}
				onChange={(event) => onChange({ user: event.target.value })}
			/>
			<TextField
				id="target-port"
				label={text.port}
				inputMode="numeric"
				autoComplete="off"
				value={draft.port}
				readOnly={isBusy}
				problem={problems.port}
				onChange={(event) => onChange({ port: event.target.value })}
			/>
		</div>
	);
}

export function PrivateKey({ draft, problems, isBusy, onChange }: FieldsProps) {
	const { targets: text, common } = useTexts();
	const [fileName, setFileName] = useState('');
	const read = async (file?: File) => {
		if (!file || isBusy) return;
		onChange({ key: await file.text() });
		setFileName(file.name);
	};

	return (
		<FieldFrame
			id="target-key"
			label={
				<>
					{text.privateKey} <span className="font-normal text-muted">{common.optional}</span>
				</>
			}
			problem={problems.key}
			hint={text.keyHint}
		>
			<div
				onDragOver={(event) => event.preventDefault()}
				onDrop={(event) => {
					event.preventDefault();
					read(event.dataTransfer.files[0]);
				}}
				// One field around the text and the button, so the button never covers the key.
				className={cn(FIELD, 'has-[textarea:focus]:border-control has-aria-invalid:border-danger')}
			>
				<textarea
					{...aboutField('target-key', problems.key, text.keyHint)}
					rows={4}
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
					value={draft.key}
					readOnly={isBusy}
					onChange={(event) => {
						setFileName('');
						onChange({ key: event.target.value });
					}}
					className="block min-h-24 w-full resize-y bg-transparent px-3 py-2.5 font-mono text-sm/relaxed outline-none placeholder:text-sm placeholder:text-muted pointer-coarse:text-lg"
				/>
				<label
					className={buttonStyles({
						size: 'compact',
						className:
							'm-2 gap-2.5 bg-selected hover:bg-line outline-offset-2 outline-control has-focus-visible:outline-2'
					})}
				>
					<input
						type="file"
						onChange={(event) => {
							read(event.target.files?.[0]);
							// The same file can be chosen again.
							event.target.value = '';
						}}
						className="sr-only"
					/>
					<FileTextIcon size={16} aria-hidden="true" />
					<span className="max-w-60 truncate">{fileName || text.chooseFile}</span>
				</label>
			</div>
		</FieldFrame>
	);
}

type AddressProps = FieldsProps & {
	/** A root address that fits this server, if one can be told. */
	suggestion: string | null;
	/** The one that was filled in before anything was typed. */
	filledIn?: string | null;
};

/** Who sends visitors to the applications, and under which address. */
export function Address({ draft, problems, isBusy, onChange, suggestion, filledIn }: AddressProps) {
	const text = useTexts().targets;
	const address = parseAddress(draft.url);
	const made = readyMade(draft.url);
	return (
		<>
			<Cards
				name="target-proxy"
				label={text.address}
				value={draft.proxy}
				onChange={(proxy) => !isBusy && onChange({ proxy })}
				options={(['checkship', 'own'] as const).map((value) => {
					const Icon = value === 'checkship' ? GlobeIcon : PathIcon;
					const [title, description] = text.proxies[value];
					return {
						value,
						icon: <Icon size={20} weight="duotone" aria-hidden="true" />,
						title,
						description
					};
				})}
			/>
			{draft.proxy === 'checkship' && (
				<div className="grid gap-3">
					<TextField
						id="target-url"
						type="url"
						label={text.root}
						autoComplete="off"
						placeholder="https://apps.example.com"
						value={draft.url}
						readOnly={isBusy}
						problem={problems.url}
						onChange={(event) => onChange({ url: event.target.value })}
						hint={
							address ? (
								<span>
									<Rich>{text.rootPreview(`${address.protocol}//storefront.${address.host}`)}</Rich>
									<br />
									<Rich>{made ? text.rootMade[made] : text.rootDns(address.hostname)}</Rich>
								</span>
							) : (
								text.rootHint
							)
						}
					/>
					{filledIn && filledIn === draft.url && (
						<p className="text-sm text-muted">
							<Rich>{text.filledIn(openedAt())}</Rich>
						</p>
					)}
					{suggestion && suggestion !== draft.url.trim() && (
						<div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
							<span>
								{readyMade(suggestion) ? text.noDomain : <Rich>{text.openedAt(openedAt())}</Rich>}
							</span>
							<Button size="compact" onClick={() => !isBusy && onChange({ url: suggestion })}>
								<span className="[overflow-wrap:anywhere]">{text.use(suggestion)}</span>
							</Button>
						</div>
					)}
				</div>
			)}
		</>
	);
}

type NameProps = FieldsProps & { hint: string };

export function Name({ draft, problems, isBusy, onChange, hint }: NameProps) {
	return (
		<TextField
			id="target-name"
			label={useTexts().targets.name}
			hint={hint}
			autoComplete="off"
			value={draft.name}
			readOnly={isBusy}
			problem={problems.name}
			onChange={(event) => onChange({ name: event.target.value })}
		/>
	);
}
