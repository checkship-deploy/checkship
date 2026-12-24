'use client';

import {
	ArchiveIcon,
	FileCodeIcon,
	GitBranchIcon,
	MapPinIcon,
	PackageIcon,
	RocketLaunchIcon
} from '@phosphor-icons/react/ssr';
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { REFUSALS, repositoryName } from '@/components/apps/app-page';
import { useCurrentApp, useOpenDeployment } from '@/components/apps/current-app';
import { EnvironmentSwitch, environmentOf } from '@/components/apps/environment';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailHeader, DetailSection } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Cards } from '@/components/ui/cards';
import { CodeBlock } from '@/components/ui/code-block';
import { CodeField } from '@/components/ui/code-field';
import { FileField } from '@/components/ui/file-field';
import { Fold } from '@/components/ui/fold';
import { Rich } from '@/components/ui/rich';
import { TextField } from '@/components/ui/text-field';
import { api } from '@/lib/api';
import { useEnvironment } from '@/lib/app-queries';
import { bareUrl } from '@/lib/app-state';
import { composeProblem, composeServices } from '@/lib/compose';
import { deployCommand } from '@/lib/curl';
import { ENVIRONMENTS, type Deployment, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit, type Problems } from '@/lib/use-submit';

type Kind = 'git' | 'compose' | 'archive';
type Field = 'branch' | 'commit' | 'compose' | 'archive';

const ICONS: Record<Kind, ReactNode> = {
	git: <GitBranchIcon size={20} weight="duotone" aria-hidden="true" />,
	compose: <FileCodeIcon size={20} weight="duotone" aria-hidden="true" />,
	archive: <ArchiveIcon size={20} weight="duotone" aria-hidden="true" />
};

export function NewDeployment() {
	const { apps, common } = useTexts();
	const text = apps.newDeployment;
	const { app } = useCurrentApp();
	const open = useOpenDeployment();
	const notSaved = useNotSaved();
	const query = useSearchParams();
	const repository = app.version_control?.url;
	const list = `/apps/${app.id}/deployments/`;

	const branchIn = (environment: Environment) => {
		const source = app.latest_deployments[environment]?.source;
		return source?.discriminator === 'git' ? source.data.branch : undefined;
	};

	const [environment, setEnvironment] = useState(() => environmentOf(query) ?? 'production');
	const [chosenKind, setKind] = useState<Kind>(repository ? 'git' : 'compose');
	const kind = chosenKind === 'git' && !repository ? 'compose' : chosenKind;
	const [branch, setBranch] = useState(
		() => branchIn(environment) ?? ENVIRONMENTS.map(branchIn).find(Boolean) ?? ''
	);
	const [commit, setCommit] = useState('');
	const [compose, setCompose] = useState('');
	const [composeFile, setComposeFile] = useState<File>();
	const [archive, setArchive] = useState<File>();
	const [isOpen, setIsOpen] = useState(false);

	const { live } = useEnvironment(app, environment);
	const { target } = app[environment];
	const services = composeServices(compose);
	const name = common.environments[environment].toLowerCase();

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<Field>({
		check: () => {
			const found: Problems<Field> = {};
			if (kind === 'git') {
				if (!branch.trim()) found.branch = text.problems.noBranch;
				if (commit.trim() && !/^[0-9a-f]{4,64}$/i.test(commit.trim())) {
					found.commit = text.problems.badCommit;
				}
			} else if (kind === 'compose') {
				const wrong = composeProblem(compose);
				if (wrong) found.compose = apps.compose.problems[wrong];
			} else if (!archive) {
				found.archive = text.problems.noArchive;
			} else if (!/\.(tar\.gz|tgz)$/i.test(archive.name)) {
				found.archive = text.problems.notArchive;
			}
			return found;
		},
		send: async () => {
			let body: unknown;
			if (kind === 'git') {
				const git = { branch: branch.trim(), hash: commit.trim() || undefined };
				body = { environment, git };
			} else if (kind === 'compose') {
				body = { environment, raw: compose };
			} else {
				const form = new FormData();
				form.set('environment', environment);
				form.set('archive', archive!);
				body = form;
			}
			await open(await api<Deployment>('POST', `/apps/${app.id}/deployments`, body));
		},
		explain: (error) => {
			const { code, fields } = error;
			const aboutGit = fields['git.branch'] ?? code;
			if (REFUSALS[aboutGit]) return { branch: apps.deploy.refusals[REFUSALS[aboutGit]] };
			if (fields['git.hash']) return { commit: text.problems.badCommit };
			if (fields.raw) return { compose: apps.compose.problems.empty };
			const aboutArchive = fields.archive ?? code;
			if (aboutArchive === 'max_file_size_exceeded') return { archive: text.problems.tooLarge };
			if (aboutArchive === 'invalid_file_type') return { archive: text.problems.notArchive };
			if (aboutArchive === 'invalid_archive_entry') return { archive: text.problems.badEntry };
			return { form: notSaved(error) };
		}
	});

	const kinds: Kind[] = repository ? ['git', 'compose', 'archive'] : ['compose', 'archive'];

	return (
		<>
			<DetailHeader isNested title={apps.deployments.create}>
				{text.description}
			</DetailHeader>
			<form noValidate onSubmit={submit}>
				<DetailSection icon={MapPinIcon} title={text.where}>
					<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
						<EnvironmentSwitch
							name="deploy-environment"
							value={environment}
							onChange={(environment) => {
								setEnvironment(environment);
								// A branch typed by hand stays.
								const all = ENVIRONMENTS.map(branchIn);
								if (!branch || all.includes(branch)) setBranch(branchIn(environment) ?? branch);
							}}
						/>
						<p className="text-muted [&_strong]:text-foreground">
							<Rich>
								{text.runsOn(target.name, target.url ? bareUrl(target.url) : apps.create.ownProxy)}
							</Rich>{' '}
							{live ? text.replaces(live.deployment_number) : text.first}
						</p>
					</div>
				</DetailSection>
				<DetailSection icon={PackageIcon} title={text.what}>
					<div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
						<Cards
							name="deploy-kind"
							label={text.source}
							value={kind}
							onChange={(kind) => {
								setKind(kind);
								setProblems({});
							}}
							options={kinds.map((value) => {
								const [title, description] = text.kinds[value];
								return { value, icon: ICONS[value], title, description };
							})}
							className={repository ? '@min-[34rem]:grid-cols-3' : '@min-[34rem]:grid-cols-2'}
						/>
						{kind === 'git' && repository && (
							<div className="grid items-start gap-5 @min-[34rem]:grid-cols-2">
								<TextField
									id="deploy-branch"
									label={text.branch}
									hint={text.from(repositoryName(repository))}
									placeholder="main"
									autoComplete="off"
									autoCapitalize="none"
									spellCheck={false}
									value={branch}
									problem={problems.branch}
									onChange={(event) => {
										setBranch(event.target.value);
										forget('branch');
									}}
								/>
								<TextField
									id="deploy-commit"
									label={
										<>
											{text.commit}{' '}
											<span className="font-normal text-muted">{common.optional}</span>
										</>
									}
									hint={text.commitHint}
									placeholder={text.commitPlaceholder}
									autoComplete="off"
									autoCapitalize="none"
									spellCheck={false}
									value={commit}
									problem={problems.commit}
									onChange={(event) => {
										setCommit(event.target.value);
										forget('commit');
									}}
								/>
							</div>
						)}
						{kind === 'compose' && (
							<>
								<FileField
									id="deploy-compose-file"
									what={text.aCompose}
									hint={text.orWrite}
									accept=".yml,.yaml"
									file={composeFile}
									onChange={async (file) => {
										setComposeFile(file);
										if (!file) return;
										setCompose(await file.text());
										forget('compose');
									}}
								/>
								<CodeField
									id="deploy-compose"
									label={apps.composePage.file}
									language="yaml"
									rows={10}
									placeholder={'services:\n  app:\n    image: ...'}
									value={compose}
									problem={problems.compose}
									hint={
										<span>
											{services.length > 0 && text.found(services.join(', '))} {text.opens}
										</span>
									}
									onChange={(value) => {
										setCompose(value);
										forget('compose');
									}}
								/>
							</>
						)}
						{kind === 'archive' && (
							<FileField
								id="deploy-archive"
								what={text.anArchive}
								hint={text.archiveHint}
								accept=".tar.gz,.tgz,application/gzip"
								file={archive}
								problem={problems.archive}
								onChange={(file) => {
									setArchive(file);
									forget('archive');
								}}
							/>
						)}
					</div>
				</DetailSection>
				<div className="relative border-b border-line px-(--gutter) py-3">
					<Fold title={text.script} isOpen={isOpen} onToggle={setIsOpen}>
						<CodeBlock
							isWrapped
							label={text.command}
							copyLabel={text.copyCommand}
							code={
								isOpen
									? deployCommand(
											window.location.origin,
											app.id,
											environment,
											kind === 'git'
												? { kind, branch: branch.trim(), commit: commit.trim() }
												: kind === 'compose'
													? { kind, compose }
													: { kind, file: archive?.name }
										)
									: ''
							}
						/>
						<p className="mb-3 max-w-[75ch] text-sm text-muted">{text.key}</p>
					</Fold>
					<EdgeMark />
				</div>
				<div className="grid gap-4 px-(--gutter) py-(--header-space)">
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							loadingLabel={apps.deploy.sending}
						>
							{apps.overview.deployTo(name)}
						</Button>
						<ButtonLink href={list}>{apps.deployment.cancel}</ButtonLink>
					</div>
				</div>
			</form>
		</>
	);
}
