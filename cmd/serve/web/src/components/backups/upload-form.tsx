'use client';

import {
	ArchiveIcon,
	FileMagnifyingGlassIcon,
	PathIcon,
	UploadSimpleIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { FileField } from '@/components/ui/file-field';
import { SelectField } from '@/components/ui/select-field';
import { ApiError, upload } from '@/lib/api';
import type { Backup } from '@/lib/app-queries';
import { ENVIRONMENTS, useApps, useBackupStorage, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { FormAside } from './form-aside';
import { useHome, useRefusals, useSize } from './parts';

const TOO_LARGE = ['archive_too_large', 'max_file_size_exceeded'];
const NOT_A_BACKUP = [
	'manifest_missing',
	'invalid_file_type',
	'invalid_archive_entry',
	'unsupported_archive_format',
	'invalid_volume_key'
];
const ICONS = [UploadSimpleIcon, FileMagnifyingGlassIcon, ArchiveIcon];

/** Adds the file of a backup to the list. Nothing is restored by it. */
export function UploadBackup() {
	const { backups, actions, common } = useTexts();
	const text = backups.uploadPage;
	const { app: ownApp, home, isNested } = useHome();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const refusals = useRefusals();
	const size = useSize();
	const { data: apps = [] } = useApps();
	const { data: storage } = useBackupStorage();
	const [file, setFile] = useState<File>();
	const [app, setApp] = useState(ownApp ?? '');
	const [environment, setEnvironment] = useState<Environment | ''>('');
	const [sent, setSent] = useState<number>();
	const call = useRef<AbortController>(null);
	const most = storage?.max_upload_size;

	// Nobody waits for it any more.
	useEffect(() => () => call.current?.abort(), []);

	const { problems, isBusy, submit, forget } = useSubmit<'archive' | 'app'>({
		check: () => ({
			...(!file
				? { archive: text.noFile }
				: !/\.(tar\.gz|tgz)$/i.test(file.name)
					? { archive: text.notBackup }
					: most && file.size > most && { archive: text.tooLarge }),
			...(!app && { app: text.noApp })
		}),
		send: async () => {
			const body = new FormData();
			body.set('archive', file!);
			if (environment) body.set('environment', environment);
			call.current = new AbortController();
			setSent(0);
			try {
				const backup = await upload<Backup>(
					`/apps/${app}/backups/upload`,
					body,
					(done, all) => setSent(done / all),
					call.current.signal
				);
				await Promise.all(
					['backups', 'apps', 'jobs'].map((topic) =>
						client.invalidateQueries({ queryKey: [topic] })
					)
				);
				const page = `${home}${backup.id}/`;
				note(text.added, page);
				router.push(page);
			} catch (error) {
				// Stopped by the person who sent it.
				if (!(error instanceof ApiError && error.code === 'stopped')) throw error;
			} finally {
				setSent(undefined);
			}
		},
		explain: (error) => {
			const code = error.fields.archive ?? error.code;
			if (TOO_LARGE.includes(code)) return { archive: text.tooLarge };
			if (NOT_A_BACKUP.includes(code)) return { archive: text.notBackup };
			if (code in refusals) return { archive: refusals[code] };
			return { form: notSaved(error) };
		}
	});

	return (
		<>
			<DetailHeader isNested={isNested} title={text.title}>
				{text.what}
			</DetailHeader>
			<Halves
				asideLabel={text.plan}
				aside={
					<FormAside
						icon={PathIcon}
						title={text.plan}
						items={text.steps.map(([title, note], index) => [ICONS[index], title, note])}
					/>
				}
			>
				<form noValidate onSubmit={submit} className="grid max-w-2xl gap-6">
					<fieldset disabled={isBusy} className="grid gap-6">
						<FileField
							id="backup-archive"
							what={text.file}
							hint={most ? text.hint(size(most)) : '.tar.gz'}
							accept=".tar.gz,.tgz,application/gzip"
							file={file}
							problem={problems.archive}
							onChange={(file) => {
								setFile(file);
								forget('archive');
							}}
						/>
						{!isNested && (
							<SelectField
								id="backup-app"
								label={text.belongs}
								options={[
									['', text.choose],
									...apps
										.filter(({ cleanup_requested_at }) => !cleanup_requested_at)
										.map(({ id, name }) => [id, name] as const)
								]}
								value={app}
								problem={problems.app}
								onChange={(app) => {
									setApp(app);
									forget('app');
								}}
							/>
						)}
						<SelectField
							id="backup-environment"
							label={common.environment}
							options={[
								['', text.asWritten],
								...ENVIRONMENTS.map((name) => [name, common.environments[name]] as const)
							]}
							value={environment}
							onChange={setEnvironment}
						/>
					</fieldset>
					{sent !== undefined && file && (
						<div className="grid gap-2">
							<span
								role="progressbar"
								aria-label={text.progress}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={Math.round(sent * 100)}
								className="block h-1.5 bg-selected"
							>
								<i
									className="bar-moves live-stripes block h-full"
									style={{ width: `${sent * 100}%` }}
								/>
							</span>
							<p className="text-sm text-muted tabular-nums">
								{sent >= 1 ? text.checking : text.sent(size(file.size * sent), size(file.size))}
							</p>
						</div>
					)}
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							icon={<UploadSimpleIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							loadingLabel={text.sending}
						>
							{text.submit}
						</Button>
						{isBusy ? (
							<Button onClick={() => call.current?.abort()}>{text.stop}</Button>
						) : (
							<ButtonLink href={home}>{actions.cancel}</ButtonLink>
						)}
					</div>
				</form>
			</Halves>
		</>
	);
}
