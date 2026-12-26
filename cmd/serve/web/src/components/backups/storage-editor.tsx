'use client';

import {
	CloudArrowUpIcon,
	FileTextIcon,
	GlobeIcon,
	HardDriveIcon,
	HardDrivesIcon,
	KeyIcon,
	PlugsConnectedIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNotSaved, NotSaved } from '@/components/apps/not-saved';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { Cards } from '@/components/ui/cards';
import { Path, type Step } from '@/components/ui/path';
import { SelectField } from '@/components/ui/select-field';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { TickBox } from '@/components/ui/tick-box';
import { api, ApiError } from '@/lib/api';
import { isOnThisServer } from '@/lib/backups';
import {
	useApps,
	useTargets,
	type App,
	type BackupStorage,
	type StorageMode,
	type Target
} from '@/lib/queries';
import {
	checkStorage,
	externalOf,
	isOtherPlace,
	PROVIDERS,
	providerOf,
	TEST_STEPS,
	testStop,
	withEndpoint,
	withProvider,
	type StorageDraft,
	type StorageField
} from '@/lib/storage';
import { connection, targetState, usesOf } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { Hint, MARKS, useBackupError, useRefusals } from './parts';

const MODES = {
	external: GlobeIcon,
	builtin: HardDrivesIcon,
	local: HardDriveIcon
} satisfies Record<StorageMode, unknown>;
const TEST_ICONS = [GlobeIcon, KeyIcon, HardDriveIcon, FileTextIcon];
/** What the API calls the fields. */
const FIELDS: Record<string, StorageField> = {
	'external.endpoint': 'endpoint',
	'external.bucket': 'bucket',
	'external.access_key': 'accessKey',
	'external.secret_key': 'secretKey',
	target_id: 'target'
};

type Test = { state: 'busy' } | { state: 'works' } | { state: 'failed'; code: string };

type StorageEditorProps = {
	storage: BackupStorage;
	/** Copies in the storage used now. */
	copies: number;
	/** Its name. */
	place: string;
	onClose: () => void;
};

/** Where copies go. An S3 storage is tested before it is saved, and can be tested before that. */
export function StorageEditor({ storage, copies, place, onClose }: StorageEditorProps) {
	const { backups, common, actions } = useTexts();
	const text = backups.storage;
	const client = useQueryClient();
	const note = useNote();
	const notSaved = useNotSaved();
	const refusals = useRefusals();
	const { data: targets = [] } = useTargets();
	const { data: apps = [] } = useApps();
	const ready = targets.filter((target) => targetState(target) === 'ready');
	const [draft, setDraft] = useState<StorageDraft>(() => {
		const isExternal = storage.mode === 'external';
		const provider = isExternal ? providerOf(storage) : PROVIDERS[0];
		return {
			// Someone who has none came to set one up.
			mode: storage.mode === 'local' ? 'external' : storage.mode,
			target: storage.target_id ?? '',
			provider: provider.id,
			endpoint: storage.endpoint && isExternal ? storage.endpoint : '',
			bucket: isExternal ? storage.bucket : 'checkship-backups',
			region: isExternal ? storage.region : provider.region,
			accessKey: isExternal ? storage.access_key : '',
			secretKey: '',
			prefix: isExternal ? storage.prefix : '',
			useSsl: isExternal ? storage.use_ssl : true,
			pathStyle: isExternal ? storage.path_style : provider.pathStyle
		};
	});
	const [test, setTest] = useState<Test>();
	const { mode, target } = draft;
	const hasSecret = storage.mode === 'external';
	const provider = PROVIDERS.find(({ id }) => id === draft.provider)!;

	const explain = (error: ApiError): Partial<Record<StorageField | 'form', string>> => {
		if (testStop(error.code) !== undefined) {
			setTest({ state: 'failed', code: error.code });
			// The test says it all. The form has to stay as it is.
			return { form: '' };
		}
		const found = Object.entries(error.fields).flatMap(([name, code]) =>
			FIELDS[name] ? [[FIELDS[name], code === 'required' ? text.needed : code]] : []
		);
		if (found.length > 0) return Object.fromEntries(found);
		return { form: refusals[error.code] ?? notSaved(error) };
	};
	const check = () =>
		Object.fromEntries(
			Object.entries(checkStorage(draft, hasSecret)).map(([field, problem]) => [
				field,
				text[problem]
			])
		);

	const { problems, setProblems, showProblems, isBusy, submit, forget } = useSubmit<StorageField>({
		check,
		send: async () => {
			setTest(undefined);
			await api('PUT', '/backup-storage', {
				mode,
				...(mode === 'builtin' && { target_id: target }),
				...(mode === 'external' && { external: externalOf(draft) })
			});
			await Promise.all(
				['backup-storage', 'backups', 'jobs'].map((topic) =>
					client.invalidateQueries({ queryKey: [topic] })
				)
			);
			note(copies > 0 && isOtherPlace(draft, storage) ? text.savedMoving : text.saved);
			onClose();
		},
		explain
	});

	const change = (some: Partial<StorageDraft>, ...fields: StorageField[]) => {
		setDraft({ ...draft, ...some });
		setTest(undefined);
		forget(...fields);
	};
	const run = async (form: HTMLFormElement) => {
		if (test?.state === 'busy' || isBusy) return;
		const found = check();
		if (Object.keys(found).length > 0) return showProblems(form, found);
		setProblems({});
		const busy: Test = { state: 'busy' };
		setTest(busy);
		const answer: Test = await api('POST', '/backup-storage/test', { external: externalOf(draft) })
			.then((): Test => ({ state: 'works' }))
			.catch((error: ApiError): Test => {
				const isTest = testStop(error.code) !== undefined;
				if (!isTest) showProblems(form, explain(error));
				return { state: 'failed', code: isTest ? error.code : '' };
			});
		// An answer to a test from before a change is about something else.
		const next = answer.state === 'failed' && !answer.code ? undefined : answer;
		setTest((now) => (now === busy ? next : now));
	};

	const field = (name: Exclude<StorageField, 'target'> | 'region' | 'prefix') => ({
		id: `storage-${name}`,
		value: draft[name],
		readOnly: isBusy,
		problem: name === 'region' || name === 'prefix' ? undefined : problems[name],
		autoComplete: 'off',
		autoCapitalize: 'none',
		spellCheck: false,
		onChange: ({ target: { value } }: { target: { value: string } }) =>
			change({ [name]: value }, ...(name === 'region' || name === 'prefix' ? [] : [name]))
	});

	return (
		<form noValidate onSubmit={submit} className="grid gap-6">
			<Cards
				name="storage-mode"
				label={text.where}
				value={mode}
				onChange={(mode) => change({ mode })}
				className="@min-[40rem]:grid-cols-3"
				options={(['external', 'builtin', 'local'] as const).map((value) => {
					const ModeIcon = MODES[value];
					const [title, description] = text.modes[value];
					return {
						value,
						icon: <ModeIcon size={20} weight="duotone" aria-hidden="true" />,
						title,
						description,
						isDisabled: isBusy
					};
				})}
			/>
			{mode === 'builtin' && (
				<div className="grid max-w-lg gap-4">
					<SelectField
						id="storage-target"
						label={text.target}
						options={[
							...(ready.some(({ id }) => id === target) ? [] : [['', '–'] as const]),
							...ready.map(({ id, name }) => [id, name] as const)
						]}
						value={ready.some(({ id }) => id === target) ? target : ''}
						problem={problems.target}
						hint={targets.length > 0 && ready.length === 0 ? text.noTargets : undefined}
						onChange={(target) => change({ target }, 'target')}
					/>
					<SameMachine target={ready.find(({ id }) => id === target)} apps={apps} />
				</div>
			)}
			{mode === 'external' && (
				<div className="grid max-w-2xl gap-5">
					<SelectField
						id="storage-provider"
						label={text.provider}
						options={PROVIDERS.map(({ id, name }) => [id, name ?? text.otherProvider] as const)}
						value={draft.provider}
						onChange={(id) => change(withProvider(draft, id))}
					/>
					<TextField
						{...field('endpoint')}
						onChange={({ target }) => change(withEndpoint(draft, target.value), 'endpoint')}
						label={text.endpoint}
						hint={text.endpointHint}
						placeholder={provider.endpoint}
						inputMode="url"
					/>
					<div className="grid items-start gap-5 @min-[40rem]:grid-cols-2">
						<TextField {...field('bucket')} label={text.bucket} hint={text.bucketHint} />
						<TextField {...field('region')} label={text.region} placeholder={provider.region} />
					</div>
					<TextField {...field('accessKey')} label={text.accessKey} />
					<PasswordField
						{...field('secretKey')}
						autoComplete="new-password"
						label={text.secretKey}
						placeholder={hasSecret ? text.secretSaved : undefined}
					/>
					<TextField
						{...field('prefix')}
						label={
							<>
								{text.prefix} <span className="font-normal text-muted">{common.optional}</span>
							</>
						}
						placeholder="checkship/"
					/>
					<TickBox
						label={text.https}
						hint={!draft.useSsl && <Hint>{text.noHttps}</Hint>}
						isTicked={draft.useSsl}
						onChange={(useSsl) => change({ useSsl })}
					/>
					<TickBox
						label={text.pathStyle}
						hint={text.pathStyleHint}
						isTicked={draft.pathStyle}
						onChange={(pathStyle) => change({ pathStyle })}
					/>
				</div>
			)}
			{mode === 'external' && test && <TestResult test={test} />}
			{mode === 'external' && isOnThisServer(draft.endpoint, targets, apps) && (
				<div role="status" className="max-w-[75ch]">
					<Hint>{text.sameMachine}</Hint>
				</div>
			)}
			{copies > 0 && isOtherPlace(draft, storage) && (
				<div className="max-w-[75ch]">
					{mode === 'local' ? (
						<Hint>{text.moveHere(copies, place)}</Hint>
					) : (
						<Hint icon={<CloudArrowUpIcon size={16} aria-hidden="true" className="text-muted" />}>
							{text.moveThere(copies, place)}
						</Hint>
					)}
				</div>
			)}
			<NotSaved>{problems.form}</NotSaved>
			<div className="flex flex-wrap items-center gap-3">
				<Button
					type="submit"
					variant="primary"
					size="compact"
					isLoading={isBusy}
					loadingLabel={common.saving}
				>
					{common.save}
				</Button>
				{mode === 'external' && (
					<Button
						size="compact"
						icon={<PlugsConnectedIcon size={16} aria-hidden="true" />}
						isLoading={test?.state === 'busy'}
						loadingLabel={text.testing}
						onClick={({ currentTarget }) => void run(currentTarget.form!)}
					>
						{text.test}
					</Button>
				)}
				<Button size="compact" onClick={() => !isBusy && onClose()}>
					{actions.cancel}
				</Button>
			</div>
		</form>
	);
}

/** Copies on the machine of the data are lost with it. */
function SameMachine({ target, apps }: { target?: Target; apps: App[] }) {
	const text = useTexts().backups.storage;
	if (!target) return null;
	const count = usesOf(apps, target.id).length;
	return (
		<div role="status">
			{connection(target) === null ? (
				<Hint>{text.sameServer}</Hint>
			) : count > 0 ? (
				<Hint>{text.sameTarget(count, target.name)}</Hint>
			) : (
				<Hint icon={MARKS.good}>{text.apart}</Hint>
			)}
		</div>
	);
}

/** What the test did, and where it stopped. */
function TestResult({ test }: { test: Test }) {
	const text = useTexts().backups.storage;
	const errorOf = useBackupError();
	const stop = test.state === 'failed' ? (testStop(test.code) ?? 0) : 4;
	const wayOf = (index: number): Step['way'] => {
		// They are one question to the server, which answers at the end.
		if (test.state === 'busy') return 'busy';
		if (index < stop) return undefined;
		return index === stop ? 'broken' : 'unreachable';
	};
	const [what, todo] = test.state === 'failed' ? errorOf(test.code) : [];
	return (
		<div className="grid gap-6 rounded-md border border-line p-5">
			<Path
				label={text.tests.title}
				steps={TEST_STEPS.map((name, index) => {
					const StepIcon = TEST_ICONS[index];
					return {
						icon: <StepIcon size={20} weight="duotone" aria-hidden="true" />,
						title: text.tests[name],
						way: wayOf(index)
					};
				})}
			/>
			<div role={test.state === 'failed' ? 'alert' : 'status'}>
				{test.state === 'failed' ? (
					<Hint icon={MARKS.bad}>
						<b className="font-semibold">{what}.</b> {todo}
					</Hint>
				) : test.state === 'works' ? (
					<Hint icon={MARKS.good}>{text.works}</Hint>
				) : (
					<Hint icon={MARKS.busy}>{text.testing}</Hint>
				)}
			</div>
		</div>
	);
}
