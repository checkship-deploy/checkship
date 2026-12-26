'use client';

import {
	CloudIcon,
	DesktopIcon,
	GearSixIcon,
	GlobeIcon,
	HardDrivesIcon,
	KeyIcon,
	TagIcon,
	TrashIcon,
	UserCircleIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { SettingForm, SettingRow } from '@/components/ui/setting-row';
import { api } from '@/lib/api';
import { useApps, useCloudflare, useStorageTarget, type Target } from '@/lib/queries';
import {
	addressFrom,
	betterAddress,
	checkTarget,
	connection,
	dockerOf,
	openedAt,
	parseAddress,
	refusedFields,
	suggestAddress,
	targetState,
	usesOf,
	type Draft,
	type TargetField
} from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { CloudflareDetails } from './cloudflare';
import {
	Address,
	draftOf,
	explained,
	Name,
	PrivateKey,
	UserAndPort,
	type FieldsProps
} from './fields';

type Row = 'name' | 'user' | 'key' | 'address' | 'cloudflare' | 'delete';

export function TargetSettings({ target, targets }: { target: Target; targets: Target[] }) {
	const { targets: text } = useTexts();
	// Other pages link to the address: /targets/:id/settings/?change=address
	const asked = useSearchParams().get('change');
	const [open, setOpen] = useState<Row | null>(asked === 'address' ? 'address' : null);
	const note = useNote();
	const { data: cloudflare } = useCloudflare(target.id, Boolean(target.url));
	const place = connection(target);
	const address = target.url && parseAddress(target.url)?.host;
	const better = betterAddress(target, openedAt());
	const { data: apps } = useApps();
	const isUsed = usesOf(apps ?? [], target.id).length > 0;

	const row = (name: Row) => ({
		isOpen: open === name,
		onOpen: () => {
			note('');
			setOpen(name);
		},
		onClose: () => setOpen(null)
	});
	const form = { target, targets, onClose: () => setOpen(null) };

	return (
		<>
			<DetailSection icon={GearSixIcon} title={text.settings}>
				<div className="-my-2 grid">
					<SettingRow icon={TagIcon} label={text.name} value={target.name} {...row('name')}>
						<Editor
							{...form}
							fields={['name']}
							bodyOf={({ name }) => ({ name: name.trim() })}
							saved={text.nameSaved}
						>
							{(props) => <Name {...props} hint={text.nameHint} />}
						</Editor>
					</SettingRow>
					{place ? (
						<>
							<SettingRow
								icon={HardDrivesIcon}
								label={text.server}
								value={<Rich>{text.serverFixed(place.host)}</Rich>}
							/>
							<SettingRow
								icon={UserCircleIcon}
								label={text.userAndPort}
								value={<Rich>{text.userPort(place.user, place.port)}</Rich>}
								{...row('user')}
							>
								<Editor
									{...form}
									fields={['user', 'port']}
									bodyOf={(draft) => ({ docker: dockerOf(draft) })}
									effect={text.reconfigures}
									saved={text.savedAgain}
								>
									{(props) => <UserAndPort {...props} />}
								</Editor>
							</SettingRow>
							<SettingRow
								icon={KeyIcon}
								label={text.privateKey}
								value={target.provider.data.private_key ? text.keySaved : text.keyNone}
								button={target.provider.data.private_key ? text.keyReplace : text.keyAdd}
								{...row('key')}
							>
								<Editor
									{...form}
									fields={['key']}
									bodyOf={(draft) => ({ docker: dockerOf(draft) })}
									effect={text.reconfigures}
									saved={text.savedAgain}
								>
									{(props) => <PrivateKey {...props} />}
								</Editor>
							</SettingRow>
						</>
					) : (
						<SettingRow icon={DesktopIcon} label={text.server} value={text.serverLocal} />
					)}
					<SettingRow
						icon={GlobeIcon}
						label={text.address}
						value={address ? <Rich>{text.addressAuto(address)}</Rich> : text.addressOwn}
						{...row('address')}
					>
						<Editor
							{...form}
							fields={['url']}
							start={better ? { url: better } : undefined}
							bodyOf={({ proxy, url }) => ({ url: proxy === 'own' ? null : url.trim() })}
							effect={
								!isUsed ? text.reconfigures : target.url ? text.addressMoves : text.addressStarts
							}
							saved={text.savedAgain}
						>
							{(props) => (
								<Address
									{...props}
									suggestion={place ? suggestAddress(place.host) : addressFrom(openedAt())}
									filledIn={better}
								/>
							)}
						</Editor>
					</SettingRow>
					{cloudflare?.connected && (
						<SettingRow
							icon={CloudIcon}
							label="Cloudflare"
							value={text.cloudflare.connected(
								cloudflare.account_name ?? '',
								cloudflare.zones.length
							)}
							button={text.cloudflare.show}
							{...row('cloudflare')}
						>
							<CloudflareDetails
								target={target}
								cloudflare={cloudflare}
								onClose={() => setOpen(null)}
							/>
						</SettingRow>
					)}
				</div>
			</DetailSection>
			<DeleteTarget target={target} {...row('delete')} />
		</>
	);
}

type EditorProps = {
	target: Target;
	targets: Target[];
	fields: TargetField[];
	/** What is filled in already, in place of what is saved. */
	start?: Partial<Draft>;
	/** What the API needs for these fields. */
	bodyOf: (draft: Draft) => object;
	effect?: string;
	saved: string;
	onClose: () => void;
	children: (props: FieldsProps) => ReactNode;
};

/** Changes one setting, starting from what is saved. */
function Editor(props: EditorProps) {
	const { target, targets, fields, start, bodyOf, effect, saved, onClose, children } = props;
	const { problems: words } = useTexts().targets;
	const client = useQueryClient();
	const note = useNote();
	const [draft, setDraft] = useState(() => ({ ...draftOf(target), ...start }));

	const { problems, isBusy, submit, forget } = useSubmit<TargetField>({
		check: () => {
			const others = targets.filter(({ id }) => id !== target.id);
			return explained(checkTarget(draft, fields, others), words);
		},
		send: async () => {
			// The server does nothing when nothing changed, so don't say that it does.
			if (isSame(bodyOf(draft), bodyOf(draftOf(target)))) return onClose();
			await api('PATCH', `/targets/${target.id}`, bodyOf(draft));
			await client.invalidateQueries({ queryKey: ['targets'] });
			note(saved);
			onClose();
		},
		explain: (error) => explained(refusedFields(error.fields), words)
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
				draft,
				problems,
				isBusy,
				onChange: (changes) => {
					setDraft({ ...draft, ...changes });
					forget(...fields);
				}
			})}
		</SettingForm>
	);
}

const isSame = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

type DeleteTargetProps = {
	target: Target;
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
};

function DeleteTarget({ target, isOpen, onOpen, onClose }: DeleteTargetProps) {
	const { targets, common } = useTexts();
	const text = targets.remove;
	const client = useQueryClient();
	const router = useRouter();
	const { data: apps } = useApps();
	const { data: storageTarget } = useStorageTarget();
	const uses = usesOf(apps ?? [], target.id);
	const hasBackups = storageTarget === target.id;
	const isBusy = targetState(target) === 'configuring';

	const remove = async () => {
		await api('DELETE', `/targets/${target.id}`);
		// Known here before the next answer of the server, which may not have it any more.
		const cleanup_requested_at = new Date().toISOString();
		client.setQueryData<Target[]>(['targets'], (all) =>
			all?.map((one) => (one.id === target.id ? { ...one, cleanup_requested_at } : one))
		);
		router.push(`/targets/${target.id}/`);
	};

	return (
		<DetailSection label={text.title}>
			<div className="-my-3.5">
				<SettingRow
					icon={TrashIcon}
					label={text.title}
					value={isBusy ? text.busy : uses.length > 0 ? text.used(uses.length) : text.free}
					button={common.delete}
					isDanger
					isOpen={isOpen && !isBusy}
					onOpen={isBusy || !apps ? undefined : onOpen}
					onClose={onClose}
				>
					{uses.length > 0 || hasBackups ? (
						<>
							<p>
								{uses.length > 0
									? `${text.move(uses.length)}${hasBackups ? ` ${text.alsoBackups}` : ''}`
									: text.backups}
							</p>
							{uses.length > 0 && (
								<ul className="grid">
									{uses.map(({ app, environments }) => (
										<li key={app.id} className="flex min-h-9 flex-wrap items-center gap-x-3">
											<Link
												href={`/apps/${app.id}/`}
												className="font-medium underline underline-offset-4"
											>
												{app.name}
											</Link>
											<span className="text-muted">
												{environments.map((name) => common.environments[name]).join(', ')}
											</span>
										</li>
									))}
								</ul>
							)}
							{hasBackups && (
								<Link
									href="/backups/storage/"
									className="justify-self-start underline underline-offset-4"
								>
									{text.backupStorage}
								</Link>
							)}
							<div>
								<Button size="compact" autoFocus onClick={onClose}>
									{common.close}
								</Button>
							</div>
						</>
					) : (
						<Question
							text={connection(target) ? text.remote : text.local}
							name={target.name}
							confirm={text.confirm}
							confirming={common.deleting}
							refusals={{
								target_hosts_backup_storage: text.backups,
								target_configuration_in_progress: text.busy,
								target_in_use: text.inUse
							}}
							onConfirm={remove}
							onCancel={onClose}
						/>
					)}
				</SettingRow>
			</div>
		</DetailSection>
	);
}
