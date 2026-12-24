'use client';

import {
	ArrowUUpLeftIcon,
	CopyIcon,
	CubeIcon,
	DownloadSimpleIcon,
	FileCodeIcon,
	PackageIcon,
	RocketLaunchIcon,
	SignpostIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { Cross } from '@/components/layout/cross';
import { Alert } from '@/components/layout/detail';
import { Button } from '@/components/ui/button';
import { Checks } from '@/components/ui/checks';
import { CodeField } from '@/components/ui/code-field';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { api } from '@/lib/api';
import type { AppDetail } from '@/lib/app-queries';
import { copyText } from '@/lib/clipboard';
import { composeProblem, composeServices } from '@/lib/compose';
import { deploymentOutcome, type Deployment, type Environment } from '@/lib/queries';
import { saveFile } from '@/lib/save-file';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { deploymentPath, useCurrentApp, useOpenDeployment } from './current-app';
import { EnvironmentSwitch } from './environment';
import { TemplateLogo } from './mark';
import { NotSaved, useNotSaved } from './not-saved';

const otherThan = (environment: Environment): Environment =>
	environment === 'production' ? 'staging' : 'production';

/** The compose file that was deployed last. Only that kind of deployment leaves its file here. */
function fileOf(app: AppDetail, environment: Environment) {
	const source = app.latest_deployments[environment]?.source;
	return source?.discriminator === 'raw' ? source.data : undefined;
}

/** What an environment runs, to change it and deploy it again. */
export function ComposePage() {
	const { apps, common } = useTexts();
	const text = apps.composePage;
	const { app } = useCurrentApp();
	const open = useOpenDeployment();
	const note = useNote();
	const notSaved = useNotSaved();
	const [environment, setEnvironment] = useState<Environment>('production');
	// Each environment keeps what was typed while the other one is shown.
	const [drafts, setDrafts] = useState<Partial<Record<Environment, string>>>({});
	const last = app.latest_deployments[environment];
	const saved =
		fileOf(app, environment) ?? (last ? undefined : fileOf(app, otherThan(environment))) ?? '';
	const compose = drafts[environment] ?? saved;
	const wrong = composeProblem(compose);
	const services = composeServices(compose);
	const template = templateOfApp(app);
	const name = common.environments[environment];
	const variables = `/apps/${app.id}/edit/variables/?environment=${environment}`;

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<'compose'>({
		check: () => (wrong ? { compose: apps.compose.problems[wrong] } : {}),
		send: async () => {
			const body = { environment, raw: compose };
			await open(await api<Deployment>('POST', `/apps/${app.id}/deployments`, body));
		},
		explain: (error) => ({ form: notSaved(error) })
	});

	const title = (icon: ReactNode, words: string) => (
		<h2 className="mb-3 flex items-center gap-2.5 text-lg font-semibold">
			{icon}
			{words}
		</h2>
	);

	return (
		<>
			<div className="relative flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line px-(--gutter) py-5">
				<EnvironmentSwitch
					name="compose-environment"
					value={environment}
					onChange={(environment) => {
						setEnvironment(environment);
						setProblems({});
					}}
				/>
				<p className="text-muted">{text.what(name.toLowerCase())}</p>
				<EdgeMark />
			</div>
			{!saved && (
				<Alert>
					<div className="max-w-[80ch]">
						<From app={app} environment={environment} />
					</div>
				</Alert>
			)}
			<form
				noValidate
				onSubmit={submit}
				className="relative grid border-b border-line @min-[58rem]:grid-cols-[minmax(0,1fr)_20rem]"
			>
				<div className="grid min-w-0 content-start gap-5 px-(--gutter) py-(--header-space)">
					<CodeField
						key={environment}
						id="compose"
						label={text.file}
						language="yaml"
						rows={18}
						placeholder={'services:\n  app:\n    image: ...'}
						value={compose}
						problem={problems.compose}
						onChange={(value) => {
							setDrafts({ ...drafts, [environment]: value });
							forget('compose');
						}}
					/>
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							loadingLabel={apps.deploy.sending}
						>
							{text.submit(name.toLowerCase())}
						</Button>
						{compose !== saved && (
							<>
								<span role="status" className="ml-2 text-sm text-muted">
									{text.changed}
								</span>
								<Button
									size="compact"
									icon={<ArrowUUpLeftIcon size={16} aria-hidden="true" />}
									onClick={() => {
										setDrafts({ ...drafts, [environment]: undefined });
										setProblems({});
									}}
								>
									{text.reset}
								</Button>
							</>
						)}
					</div>
					<p className="max-w-[65ch] text-sm text-muted">{text.hint}</p>
				</div>
				<aside className="relative grid content-start gap-7 border-line px-(--gutter) py-(--header-space) @max-[58rem]:border-t @min-[58rem]:border-l @min-[58rem]:px-6">
					<section>
						{title(<CubeIcon {...ICON} />, text.services)}
						{!compose.trim() ? (
							<p className="text-muted">{text.noServices}</p>
						) : wrong ? (
							<Notice>{apps.compose.problems[wrong]}</Notice>
						) : (
							<Checks items={services.map((service) => [PackageIcon, service])} />
						)}
					</section>
					{(saved || template) && (
						<section className="grid gap-3">
							{title(<SignpostIcon {...ICON} />, text.from.title)}
							{saved && <From app={app} environment={environment} />}
							{template && (
								<div className="flex gap-2.5">
									<span className="mt-0.5 shrink-0">
										<TemplateLogo template={template} size={16} />
									</span>
									<p>
										{text.template(template.name)}{' '}
										<Link href={variables} className="underline underline-offset-4">
											{text.variables}
										</Link>
									</p>
								</div>
							)}
						</section>
					)}
					{compose.trim() && (
						<div className="flex flex-wrap gap-3">
							<Button
								size="compact"
								icon={<CopyIcon size={16} aria-hidden="true" />}
								onClick={async () => note((await copyText(compose)) ? text.copied : text.refused)}
							>
								{text.copy}
							</Button>
							<Button
								size="compact"
								icon={<DownloadSimpleIcon size={16} aria-hidden="true" />}
								onClick={() =>
									saveFile(`${app.name}-${environment}.compose.yml`, compose, 'application/yaml')
								}
							>
								{text.download}
							</Button>
						</div>
					)}
					<Cross className="-bottom-[7px] -left-[7px] @max-[58rem]:hidden" />
					<Cross className="-top-[7px] -left-[7px] @max-[58rem]:hidden" />
				</aside>
				<EdgeMark />
			</form>
		</>
	);
}

const ICON = { size: 20, weight: 'duotone', 'aria-hidden': true, className: 'text-muted' } as const;

/** Where the file in the editor comes from, or why there is none. */
function From({ app, environment }: { app: AppDetail; environment: Environment }) {
	const { apps, common } = useTexts();
	const text = apps.composePage.from;
	const last = app.latest_deployments[environment];
	const name = common.environments[environment];
	let words: ReactNode;
	if (!last) {
		const other = otherThan(environment);
		words = fileOf(app, other)
			? text.other(name.toLowerCase(), common.environments[other].toLowerCase())
			: text.nothing(name.toLowerCase());
	} else if (last.source.discriminator === 'git') {
		words = <Rich>{text.git(name, last.source.data.branch)}</Rich>;
	} else if (last.source.discriminator === 'archive') {
		words = text.archive(name);
	} else {
		const outcome = deploymentOutcome(last.state);
		words = (
			<>
				{outcome === 'succeeded'
					? text.runs(name)
					: outcome === 'failed' || outcome === 'cancelled'
						? text.failed
						: text.pending}{' '}
				<Link href={deploymentPath(last)} className="underline underline-offset-4">
					#{last.deployment_number}
				</Link>
				.
			</>
		);
	}
	return (
		<div className="flex gap-2.5">
			<FileCodeIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
			<p>{words}</p>
		</div>
	);
}
