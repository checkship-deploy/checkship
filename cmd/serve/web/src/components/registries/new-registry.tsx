'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { RegistryLogo } from '@/components/brand/registry-logo';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { EdgeMark } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Cards } from '@/components/ui/cards';
import { LinkOut } from '@/components/ui/link-out';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import type { Registry } from '@/lib/queries';
import {
	isRegistryKind,
	REGISTRY_KIND_NAMES,
	REGISTRY_KINDS,
	type RegistryKind
} from '@/lib/registries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { checkRegistry, refusedRegistry, type RegistryDraft, type RegistryField } from './form';

const filledIn = (kind: RegistryKind) => ({
	name: REGISTRY_KINDS[kind].name,
	url: REGISTRY_KINDS[kind].url
});

/** The registry that was chosen on the page before, or the first one. */
export function NewRegistry({ registries }: { registries: Registry[] }) {
	const { registries: text, common, actions } = useTexts();
	const words = text.create;
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const asked = useSearchParams().get('kind');
	const [kind, setKind] = useState<RegistryKind>(isRegistryKind(asked) ? asked : 'docker');
	const [draft, setDraft] = useState<RegistryDraft>({
		...filledIn(kind),
		hasSignIn: true,
		user: '',
		token: ''
	});
	const { short, user, tokens } = REGISTRY_KINDS[kind];
	const help = text.kinds[kind];

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<RegistryField>({
		check: () => checkRegistry(draft, ['name', 'url', 'user', 'token'], registries, text.problems),
		send: async () => {
			const { id } = await api<Registry>('POST', '/registries', {
				name: draft.name.trim(),
				url: draft.url.trim(),
				credentials: draft.hasSignIn
					? { username: draft.user.trim(), password: draft.token }
					: undefined
			});
			await client.invalidateQueries({ queryKey: ['registries'] });
			note(words.done, `/registries/${id}/`);
			router.push(`/registries/${id}/`);
		},
		explain: (error) => refusedRegistry(error.fields, text.problems)
	});

	const field = (name: RegistryField) => ({
		id: `registry-${name}`,
		value: draft[name],
		readOnly: isBusy,
		problem: problems[name],
		onChange: (event: { target: { value: string } }) => {
			setDraft({ ...draft, [name]: event.target.value });
			forget(name);
		}
	});

	return (
		<>
			<DetailHeader title={text.newRegistry}>{words.description}</DetailHeader>
			<div className="relative border-b border-line px-(--gutter) py-6">
				<Cards
					isCentered
					className="grid-cols-2 @min-[40rem]:grid-cols-5"
					name="registry-kind"
					label={words.registry}
					value={kind}
					onChange={(chosen) => {
						if (isBusy) return;
						setKind(chosen);
						setDraft({ ...draft, ...filledIn(chosen) });
						setProblems({});
					}}
					options={REGISTRY_KIND_NAMES.map((value) => ({
						value,
						icon: <RegistryLogo kind={value} size={24} />,
						title: REGISTRY_KINDS[value].short || text.other
					}))}
				/>
				<EdgeMark />
			</div>
			<Halves
				aside={
					<>
						<h2 className="mb-5 flex items-center gap-2.5 text-lg font-semibold">
							<RegistryLogo kind={kind} size={24} />
							{draft.hasSignIn ? words.getToken : text.noSignIn}
						</h2>
						{draft.hasSignIn ? (
							<>
								<ol className="-mt-3 grid">
									{help.steps.map((step, index) => (
										<li
											key={step}
											className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-line py-3 not-first:border-t"
										>
											<span aria-hidden="true" className="text-muted tabular-nums">
												{index + 1}
											</span>
											<span>
												<Rich>{step}</Rich>
											</span>
										</li>
									))}
								</ol>
								{tokens && (
									<p className="mt-3">
										<LinkOut href={tokens}>{words.open(short)}</LinkOut>
									</p>
								)}
								<p className="mt-4 text-sm text-muted">{words.onlyReads}</p>
							</>
						) : (
							<p className="text-muted">{words.onlyPublic}</p>
						)}
					</>
				}
			>
				<form noValidate onSubmit={submit} className="grid gap-5">
					{problems.form && <Notice>{problems.form}</Notice>}
					<TextField
						{...field('name')}
						label={text.name}
						placeholder={text.namePlaceholder}
						autoComplete="off"
					/>
					<TextField
						{...field('url')}
						type="url"
						label={text.address}
						placeholder="https://registry.example.com"
						autoComplete="off"
					/>
					<TickBox
						label={words.needsSignIn}
						isTicked={draft.hasSignIn}
						onChange={(hasSignIn) => {
							if (isBusy) return;
							setDraft({ ...draft, hasSignIn });
							forget('user', 'token');
						}}
					/>
					{draft.hasSignIn && (
						<>
							<TextField
								{...field('user')}
								label={text.user}
								hint={help.user}
								placeholder={user}
								autoComplete="off"
								autoCapitalize="none"
								spellCheck={false}
							/>
							<PasswordField {...field('token')} label={text.token} autoComplete="new-password" />
						</>
					)}
					<div className="flex flex-wrap gap-3">
						<Button
							type="submit"
							variant="primary"
							isLoading={isBusy}
							loadingLabel={common.creating}
						>
							{words.submit}
						</Button>
						<ButtonLink href="/registries/">{actions.cancel}</ButtonLink>
					</div>
				</form>
			</Halves>
		</>
	);
}
