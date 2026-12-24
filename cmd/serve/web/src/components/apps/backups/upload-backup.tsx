'use client';

import { UploadSimpleIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailHeader } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { FileField } from '@/components/ui/file-field';
import { SelectField } from '@/components/ui/select-field';
import { api } from '@/lib/api';
import type { Backup } from '@/lib/app-queries';
import { ENVIRONMENTS, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';

const TOO_LARGE = ['archive_too_large', 'max_file_size_exceeded'];
const NOT_A_BACKUP = [
	'manifest_missing',
	'invalid_file_type',
	'invalid_archive_entry',
	'checksum_mismatch'
];

export function UploadBackup() {
	const { apps, actions, common } = useTexts();
	const text = apps.backups.uploadPage;
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const list = `/apps/${app.id}/backups/`;
	const [file, setFile] = useState<File>();
	const [environment, setEnvironment] = useState<Environment | ''>('');

	const { problems, isBusy, submit, forget } = useSubmit<'archive'>({
		check: () => {
			if (!file) return { archive: text.noFile };
			return /\.(tar\.gz|tgz)$/i.test(file.name) ? {} : { archive: text.notBackup };
		},
		send: async () => {
			const body = new FormData();
			body.set('archive', file!);
			if (environment) body.set('environment', environment);
			const backup = await api<Backup>('POST', `/apps/${app.id}/backups/upload`, body);
			await client.invalidateQueries({ queryKey: ['apps', app.id, 'backups'] });
			const page = `${list}${backup.id}/`;
			note(text.added, page);
			router.push(page);
		},
		explain: (error) => {
			const code = error.fields.archive ?? error.code;
			if (TOO_LARGE.includes(code)) return { archive: text.tooLarge };
			if (NOT_A_BACKUP.includes(code)) return { archive: text.notBackup };
			return { form: notSaved(error) };
		}
	});

	return (
		<>
			<DetailHeader isNested title={text.title}>
				{text.what}
			</DetailHeader>
			<form
				noValidate
				onSubmit={submit}
				className="relative border-b border-line px-(--gutter) py-(--header-space)"
			>
				<div className="grid max-w-xl gap-6">
					<FileField
						id="backup-archive"
						what={text.file}
						hint=".tar.gz"
						accept=".tar.gz,.tgz,application/gzip"
						file={file}
						problem={problems.archive}
						onChange={(file) => {
							setFile(file);
							forget('archive');
						}}
					/>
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
						<ButtonLink href={list}>{actions.cancel}</ButtonLink>
					</div>
				</div>
				<EdgeMark />
			</form>
		</>
	);
}
