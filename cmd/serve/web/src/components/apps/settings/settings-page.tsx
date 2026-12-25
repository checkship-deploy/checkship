'use client';

import {
	BracketsCurlyIcon,
	GearSixIcon,
	GitBranchIcon,
	GlobeIcon,
	HardDrivesIcon,
	FlaskIcon,
	LockSimpleIcon,
	TrashIcon,
	UsersThreeIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { repositoryName } from '@/components/apps/app-page';
import { useCurrentApp, useOpenDeployment } from '@/components/apps/current-app';
import { RepositoryFields, TargetField } from '@/components/apps/fields';
import { useNotSaved } from '@/components/apps/not-saved';
import { RemoveApp } from '@/components/apps/remove-app';
import { DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { SettingForm, SettingRow } from '@/components/ui/setting-row';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { repositoryProblem, takenIn, usableTargets } from '@/lib/app-form';
import { useDomainsCheck, useVolumes, type AppChange } from '@/lib/app-queries';
import { domainStates } from '@/lib/hostname';
import { ENVIRONMENTS, useApps, useTargets, type Environment } from '@/lib/queries';
import { parseAddress } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit, type Problems } from '@/lib/use-submit';
import { StateIcon } from './domain-state';
import { useSaveEnvironment } from './use-save';

type Row = 'git' | Environment | 'delete';

export function SettingsPage() {
	const { apps, common } = useTexts();
	const text = apps.settings;
	const { app } = useCurrentApp();
	const router = useRouter();
	const note = useNote();
	const [open, setOpen] = useState<Row>();
	const { version_control } = app;

	const close = () => setOpen(undefined);
	const row = (name: Row) => ({
		isOpen: open === name,
		onOpen: () => {
			note('');
			setOpen(name);
		},
		onClose: close
	});

	return (
		<>
			<DetailSection icon={GearSixIcon} title={text.general}>
				<div className="-my-2 grid">
					<SettingRow
						icon={LockSimpleIcon}
						label={text.name}
						value={<Rich>{text.nameFixed(app.name)}</Rich>}
					/>
					<SettingRow
						icon={GitBranchIcon}
						label="Git"
						value={
							version_control ? (
								<>
									<code className="font-mono">{repositoryName(version_control.url)}</code>
									{version_control.token && `, ${text.withToken}`}
								</>
							) : (
								text.noGit
							)
						}
						{...row('git')}
					>
						<GitEditor onClose={close} />
					</SettingRow>
				</div>
			</DetailSection>
			{ENVIRONMENTS.map((environment) => (
				<EnvironmentSettings key={environment} environment={environment} row={row(environment)} />
			))}
			<DetailSection label={text.remove}>
				<div className="-my-3.5">
					<SettingRow
						icon={TrashIcon}
						label={text.remove}
						value={text.removes}
						button={common.delete}
						isDanger
						{...row('delete')}
					>
						<RemoveApp app={app} onDone={() => router.push('/apps/')} onCancel={close} />
					</SettingRow>
				</div>
			</DetailSection>
		</>
	);
}

function GitEditor({ onClose }: { onClose: () => void }) {
	const { apps } = useTexts();
	const text = apps.create;
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const note = useNote();
	const notSaved = useNotSaved();
	const { url, token: savedToken } = app.version_control ?? {};
	const [hasGit, setHasGit] = useState(Boolean(url));
	const [address, setAddress] = useState(url ?? '');
	const [token, setToken] = useState('');
	const [saved, setSaved] = useState<'kept' | 'removed'>('kept');

	const { problems, isBusy, submit, forget } = useSubmit<'repository'>({
		check: () => {
			const wrong = hasGit && repositoryProblem(address);
			return wrong ? { repository: text.problems[wrong] } : {};
		},
		send: async () => {
			await api('PATCH', `/apps/${app.id}`, {
				version_control: hasGit
					? {
							url: address.trim(),
							// Left out it is kept.
							token: token.trim() || (saved === 'removed' ? null : undefined)
						}
					: null
			} satisfies AppChange);
			await client.invalidateQueries({ queryKey: ['apps'] });
			note(apps.settings.saved);
			onClose();
		},
		explain: (error) =>
			error.fields['version_control.url']
				? { repository: text.problems.badRepository }
				: { form: notSaved(error) }
	});

	return (
		<SettingForm onSubmit={submit} onCancel={onClose} isBusy={isBusy} problem={problems.form}>
			<TickBox
				label={text.usesGit}
				hint={!hasGit && (url ? apps.settings.removesGit : text.withoutGit)}
				isTicked={hasGit}
				onChange={(isTicked) => {
					setHasGit(isTicked);
					forget('repository');
				}}
			/>
			{hasGit && (
				<RepositoryFields
					address={address}
					token={token}
					saved={savedToken ? saved : undefined}
					problem={problems.repository}
					onAddress={(address) => {
						setAddress(address);
						forget('repository');
					}}
					onToken={setToken}
					onSaved={setSaved}
				/>
			)}
		</SettingForm>
	);
}

type RowState = { isOpen: boolean; onOpen: () => void; onClose: () => void };

function EnvironmentSettings({ environment, row }: { environment: Environment; row: RowState }) {
	const { apps, common } = useTexts();
	const text = apps.settings;
	const { app } = useCurrentApp();
	const { target } = app[environment];
	const vars = app[environment].vars ?? {};
	const name = common.environments[environment];
	const services = Object.keys(vars);
	const count = Object.values(vars).reduce((sum, one) => sum + Object.keys(one).length, 0);
	const page = (which: string) => `/apps/${app.id}/edit/${which}/?environment=${environment}`;

	return (
		<DetailSection
			icon={environment === 'production' ? UsersThreeIcon : FlaskIcon}
			title={name}
			end={<p className="text-muted">{text.environments[environment]}</p>}
		>
			<div className="-my-2 grid">
				<SettingRow
					icon={HardDrivesIcon}
					label={text.target}
					value={`${target.name}, ${parseAddress(target.url ?? '')?.host ?? apps.create.ownProxy}`}
					{...row}
				>
					<TargetEditor environment={environment} onClose={row.onClose} />
				</SettingRow>
				<SettingRow
					icon={BracketsCurlyIcon}
					label={text.variables}
					value={
						count > 0
							? text.variablesOf(apps.variables.count(count), services.join(', '))
							: text.none
					}
					button={text.open}
					href={page('variables')}
					place={name}
				/>
				<SettingRow
					icon={GlobeIcon}
					label={text.domains}
					value={<DomainNames environment={environment} />}
					button={text.open}
					href={page('domains')}
					place={name}
				/>
			</div>
		</DetailSection>
	);
}

/** In the middle of a sentence. DNS and CAA stay as they are. */
const lowerFirst = (words: string) =>
	words.replace(/^[A-Z](?![A-Z])/, (letter) => letter.toLowerCase());

/** The domains of an environment, each with how it is doing. */
function DomainNames({ environment }: { environment: Environment }) {
	const { settings, domainsPage } = useTexts().apps;
	const { app } = useCurrentApp();
	const { target, domains } = app[environment];
	const names = Object.values(domains ?? {}).flat();
	const hasCheck = names.length > 0 && Boolean(target.url);
	const { data: check } = useDomainsCheck(app.id, environment, hasCheck);
	if (names.length === 0) return settings.noDomains;
	return (
		<span className="flex flex-wrap gap-x-5 gap-y-1">
			{names.map((name) => {
				const status = check?.domains.find(({ hostname }) => hostname === name);
				const states = domainStates(status, check?.https ?? false);
				const worst = states.find(({ tone }) => tone !== 'success') ?? states[0];
				const words = domainsPage.states[worst.key];
				return (
					<span key={name} className="flex min-w-0 items-center gap-2">
						<StateIcon tone={worst.tone} />
						<span className="min-w-0 [overflow-wrap:anywhere]">
							{status?.unicode ?? name}
							{worst.tone === 'success' ? (
								<span className="sr-only">, {words}</span>
							) : (
								`, ${lowerFirst(words)}`
							)}
						</span>
					</span>
				);
			})}
		</span>
	);
}

type TargetEditorProps = { environment: Environment; onClose: () => void };

function TargetEditor({ environment, onClose }: TargetEditorProps) {
	const { apps: words } = useTexts();
	const text = words.settings;
	const { app } = useCurrentApp();
	const note = useNote();
	const notSaved = useNotSaved();
	const save = useSaveEnvironment(environment);
	const openDeployment = useOpenDeployment();
	const { data: apps = [] } = useApps();
	const { data: all = [] } = useTargets();
	const { data: volumes } = useVolumes(app.id, environment);
	const current = app[environment].target;
	const [chosen, setChosen] = useState(current.id);
	const [hasMove, setHasMove] = useState(true);

	const usable = usableTargets(all);
	// The one it runs on can be on its way out.
	const targets = all.filter((one) => usable.includes(one) || one.id === current.id);
	const next = targets.find(({ id }) => id === chosen)?.name ?? '';
	const moves = chosen !== current.id && Boolean(app.latest_deployments[environment]);
	// When its target doesn't answer nobody knows, so the choice stays.
	const hasVolumes = !volumes || volumes.volumes.length > 0;
	const taken: Problems<'target'> = { target: words.create.problems.taken(next) };

	const { problems, isBusy, submit, forget } = useSubmit<'target'>({
		check: () => {
			const others = apps.filter(({ id }) => id !== app.id);
			const places = {
				production: app.production.target.id,
				staging: app.staging.target.id,
				[environment]: chosen
			};
			return takenIn(others, app.name, places) === environment ? taken : {};
		},
		send: async () => {
			if (chosen === current.id) return onClose();
			const deployment = await save({ target: chosen }, { move_volumes: hasMove });
			if (deployment) return openDeployment(deployment);
			note(text.saved);
			onClose();
		},
		explain: (error) =>
			error.fields[`${environment}.target`] === 'app_name_already_taken'
				? taken
				: { form: notSaved(error) }
	});

	return (
		<SettingForm
			onSubmit={submit}
			onCancel={onClose}
			isBusy={isBusy}
			problem={problems.form}
			save={moves ? text.saveAndMove : undefined}
		>
			<TargetField
				id={`${environment}-target`}
				label={text.runsOn}
				targets={targets}
				value={chosen}
				problem={problems.target}
				onChange={(target) => {
					setChosen(target);
					forget('target');
				}}
			/>
			{moves && (
				<>
					<Notice kind="warning">
						<Rich>{text.moves(current.name ?? '', next)}</Rich>
					</Notice>
					{hasVolumes && (
						<TickBox
							label={text.moveVolumes}
							hint={hasMove ? text.volumesMove : text.volumesStay}
							isTicked={hasMove}
							onChange={setHasMove}
						/>
					)}
				</>
			)}
		</SettingForm>
	);
}
