'use client';

import { GearSixIcon, GlobeIcon, KeyIcon, TagIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { RegistryLogo } from '@/components/brand/registry-logo';
import { DetailHeader, DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Cards } from '@/components/ui/cards';
import { Question } from '@/components/ui/question';
import { SettingForm, SettingRow } from '@/components/ui/setting-row';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { api } from '@/lib/api';
import type { Registry } from '@/lib/queries';
import { registryKind, REGISTRY_KINDS } from '@/lib/registries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { Arrive } from './arrive';
import { checkRegistry, refusedRegistry, type RegistryDraft, type RegistryField } from './form';

type Row = 'name' | 'url' | 'signIn' | 'delete';
type RegistryPageProps = { registry: Registry; registries: Registry[] };

export function RegistryPage({ registry, registries }: RegistryPageProps) {
	const { registries: text, common } = useTexts();
	const client = useQueryClient();
	const note = useNote();
	const [open, setOpen] = useState<Row | null>(null);
	const kind = registryKind(registry.url);
	const user = registry.credentials?.username;
	const close = () => setOpen(null);

	const row = (name: Row) => ({
		isOpen: open === name,
		onOpen: () => {
			note('');
			setOpen(name);
		},
		onClose: close
	});
	const form = { registry, registries, onClose: close };

	const remove = async () => {
		await api('DELETE', `/registries/${registry.id}`);
		// Without it in the list, the layout goes back there and says that it is deleted.
		await client.invalidateQueries({ queryKey: ['registries'] });
	};

	return (
		<>
			<DetailHeader title={registry.name} mark={<RegistryLogo kind={kind} size={32} />}>
				<span className="[overflow-wrap:anywhere]">{registry.url.replace(/^https?:\/\//, '')}</span>
			</DetailHeader>
			<Arrive registry={registry} />
			<DetailSection icon={GearSixIcon} title={text.settings}>
				<div className="-my-2 grid">
					<SettingRow icon={TagIcon} label={text.name} value={registry.name} {...row('name')}>
						<Editor {...form} fields={['name']} bodyOf={({ name }) => ({ name: name.trim() })}>
							{({ field }) => <TextField {...field('name')} label={text.name} autoComplete="off" />}
						</Editor>
					</SettingRow>
					<SettingRow
						icon={GlobeIcon}
						label={text.address}
						value={<code className="font-mono">{registry.url}</code>}
						{...row('url')}
					>
						<Editor
							{...form}
							fields={['url']}
							bodyOf={({ url }) => ({ url: url.trim() })}
							effect={text.fromNextDeployment}
						>
							{({ field }) => (
								<TextField {...field('url')} type="url" label={text.address} autoComplete="off" />
							)}
						</Editor>
					</SettingRow>
					<SettingRow
						icon={KeyIcon}
						label={text.signIn}
						value={user ? text.signInSaved(user) : text.signInNone}
						{...row('signIn')}
					>
						<Editor
							{...form}
							fields={['user', 'token']}
							bodyOf={({ hasSignIn, user, token }) => ({
								credentials: hasSignIn
									? { username: user.trim(), password: token || undefined }
									: null
							})}
							effect={text.fromNextDeployment}
						>
							{({ field, hasSignIn, onSignIn }) => (
								<>
									<Cards
										name="registry-sign-in"
										label={text.signIn}
										value={hasSignIn ? 'token' : 'none'}
										onChange={(value) => onSignIn(value === 'token')}
										options={[
											{
												value: 'token',
												icon: <KeyIcon size={20} weight="duotone" aria-hidden="true" />,
												title: text.withToken[0],
												description: text.withToken[1]
											},
											{
												value: 'none',
												icon: <GlobeIcon size={20} weight="duotone" aria-hidden="true" />,
												title: text.without[0],
												description: text.without[user ? 2 : 1]
											}
										]}
									/>
									{hasSignIn && (
										<>
											<TextField
												{...field('user')}
												label={text.user}
												placeholder={REGISTRY_KINDS[kind].user}
												autoComplete="off"
												autoCapitalize="none"
												spellCheck={false}
											/>
											<PasswordField
												{...field('token')}
												label={text.token}
												hint={user && text.keepToken}
												autoComplete="new-password"
											/>
										</>
									)}
								</>
							)}
						</Editor>
					</SettingRow>
				</div>
			</DetailSection>
			<DetailSection label={text.remove.title}>
				<div className="-my-3.5">
					<SettingRow
						icon={TrashIcon}
						label={text.remove.title}
						value={text.remove.description}
						button={common.delete}
						isDanger
						{...row('delete')}
					>
						<Question
							text={text.remove.question}
							name={registry.name}
							confirm={text.remove.confirm}
							confirming={common.deleting}
							onConfirm={remove}
							onCancel={close}
						/>
					</SettingRow>
				</div>
			</DetailSection>
		</>
	);
}

type Field = {
	id: string;
	value: string;
	readOnly: boolean;
	problem?: string;
	onChange: (event: { target: { value: string } }) => void;
};

type EditorProps = RegistryPageProps & {
	fields: RegistryField[];
	/** What the API needs for these fields. */
	bodyOf: (draft: RegistryDraft) => object;
	effect?: string;
	onClose: () => void;
	children: (props: {
		field: (name: RegistryField) => Field;
		hasSignIn: boolean;
		onSignIn: (hasSignIn: boolean) => void;
	}) => ReactNode;
};

/** Changes one setting, starting from what is saved. */
function Editor(props: EditorProps) {
	const { registry, registries, fields, bodyOf, effect, onClose, children } = props;
	const { registries: text, common } = useTexts();
	const client = useQueryClient();
	const note = useNote();
	const { credentials } = registry;
	const [draft, setDraft] = useState<RegistryDraft>({
		name: registry.name,
		url: registry.url,
		hasSignIn: Boolean(credentials),
		user: credentials?.username ?? '',
		token: ''
	});

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<RegistryField>({
		check: () => {
			const others = registries.filter(({ id }) => id !== registry.id);
			return checkRegistry(draft, fields, others, text.problems, Boolean(credentials));
		},
		send: async () => {
			await api('PATCH', `/registries/${registry.id}`, bodyOf(draft));
			await client.invalidateQueries({ queryKey: ['registries'] });
			note(common.saved);
			onClose();
		},
		explain: (error) => refusedRegistry(error.fields, text.problems)
	});

	return (
		<SettingForm
			onSubmit={submit}
			onCancel={onClose}
			isBusy={isBusy}
			problem={problems.form}
			note={effect}
		>
			{children({
				field: (name) => ({
					id: `registry-${name}`,
					value: draft[name],
					readOnly: isBusy,
					problem: problems[name],
					onChange: (event) => {
						setDraft({ ...draft, [name]: event.target.value });
						forget(name);
					}
				}),
				hasSignIn: draft.hasSignIn,
				onSignIn: (hasSignIn) => {
					if (isBusy) return;
					setDraft({ ...draft, hasSignIn });
					setProblems({});
				}
			})}
		</SettingForm>
	);
}
