'use client';

import {
	ArchiveIcon,
	ArrowSquareOutIcon,
	ArrowsClockwiseIcon,
	CaretDownIcon,
	FileCodeIcon,
	GaugeIcon,
	GearSixIcon,
	GitBranchIcon,
	RocketLaunchIcon,
	TerminalWindowIcon,
	UploadSimpleIcon
} from '@phosphor-icons/react/ssr';
import { useParams, usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, DetailLoader, Tabs } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed, Missing } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { buttonStyles } from '@/components/ui/button-styles';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { Menu } from '@/components/ui/menu';
import { Notice } from '@/components/ui/notice';
import { api, ApiError } from '@/lib/api';
import {
	useApp,
	useDeploymentCount,
	useEnvironment,
	type AppDetail,
	type DeploymentDetail
} from '@/lib/app-queries';
import { bareUrl, mainAddress } from '@/lib/app-state';
import {
	ENVIRONMENTS,
	deploymentOutcome,
	rememberApp,
	type Deployment,
	type Environment
} from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { CurrentApp, useCurrentApp, useOpenDeployment } from './current-app';
import { DeployAlert } from './deploy-question';
import { TemplateLogo } from './mark';
import { Outcome } from './outcome';

/** Around every page of one application. */
export function AppPage({ children }: { children: ReactNode }) {
	const { page: text, all } = useTexts().apps;
	const { id } = useParams<{ id: string }>();
	const { data: app, error, isFetching, refetch } = useApp(id);
	const isFound = Boolean(app);

	useEffect(() => {
		if (isFound) rememberApp(id);
	}, [id, isFound]);

	if (error instanceof ApiError && error.code === 'not_found') {
		return <Missing title={text.notFound} href="/apps/" back={all} />;
	}
	if (!app) {
		return error ? (
			<LoadFailed
				title={text.failed}
				reason={text.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		) : (
			<div role="status">
				<span className="sr-only">{text.loading}</span>
				<DetailLoader />
			</div>
		);
	}
	return (
		<CurrentApp key={id} app={app}>
			{app.cleanup_requested_at ? <Leaving /> : <Opened>{children}</Opened>}
		</CurrentApp>
	);
}

function Leaving() {
	const { page: text, all } = useTexts().apps;
	return (
		<>
			<Header
				state={
					<span aria-busy="true" className="flex items-center gap-2">
						<DotMatrixLoader />
						{text.deleting}
					</span>
				}
			/>
			<EmptyState
				isNested
				scene="failed"
				title={text.gone.title}
				description={text.gone.reason}
				action={<ButtonLink href="/apps/">{all}</ButtonLink>}
			/>
		</>
	);
}

function Opened({ children }: { children: ReactNode }) {
	const { page: text } = useTexts().apps;
	const { app, ask } = useCurrentApp();
	const path = usePathname();
	const { data: count } = useDeploymentCount(app.id);
	const [problem, setProblem] = useState<{ text: string; at: string }>();
	const production = useEnvironment(app, 'production').live;
	const staging = useEnvironment(app, 'staging').live;

	const page = `/apps/${app.id}/`;
	const { tabs: names } = text;
	const tab = (section: keyof typeof names, icon: typeof GaugeIcon, count?: number) => {
		const href = section === 'overview' ? page : `${page}${section}/`;
		return {
			href,
			icon,
			label: names[section],
			count,
			isCurrent: section === 'overview' ? path === page : path.startsWith(href)
		};
	};

	const number = ask?.deployment.deployment_number;
	const isAskedBelow =
		path === `${page}deployments/${number}/` ||
		(path === page &&
			(ask?.kind === 'promote' ||
				number === production?.deployment_number ||
				number === staging?.deployment_number));

	return (
		<>
			<Header
				state={<Environments app={app} />}
				actions={
					<>
						<Visit app={app} deployment={production ?? staging} />
						<DeployMenu onProblem={(text) => setProblem(text ? { text, at: path } : undefined)} />
					</>
				}
			/>
			<Tabs
				label={app.name}
				tabs={[
					tab('overview', GaugeIcon),
					tab('deployments', RocketLaunchIcon, count),
					tab('compose', FileCodeIcon),
					tab('logs', TerminalWindowIcon),
					tab('backups', ArchiveIcon),
					tab('edit', GearSixIcon)
				]}
			/>
			{problem?.at === path && (
				<Alert>
					<Notice>{problem.text}</Notice>
				</Alert>
			)}
			{ask && !isAskedBelow && <DeployAlert ask={ask} />}
			{children}
		</>
	);
}

function Header({ state, actions }: { state: ReactNode; actions?: ReactNode }) {
	const { app } = useCurrentApp();
	const template = templateOfApp(app);
	const branch = ENVIRONMENTS.map((name) => branchOf(app, name)).find(Boolean);
	return (
		<header className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-5 border-b border-line px-(--gutter) py-(--header-space)">
			<div className="max-w-full min-w-0">
				<div className="flex items-center gap-3.5">
					{template && <TemplateLogo template={template} size={32} />}
					<h1 className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
						{app.name}
					</h1>
				</div>
				<div role="status" className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1">
					{state}
				</div>
				{app.version_control && (
					<p className="mt-1.5 flex items-center gap-2 text-sm text-muted">
						<GitBranchIcon size={16} aria-hidden="true" className="shrink-0" />
						<span className="truncate">
							{[branch, repositoryName(app.version_control.url)].filter(Boolean).join(', ')}
						</span>
					</p>
				)}
			</div>
			{actions && (
				<div className="flex max-w-full flex-wrap items-center gap-3 @max-[40rem]:w-full @max-[40rem]:[&>*]:flex-1">
					{actions}
				</div>
			)}
			<EdgeMark />
		</header>
	);
}

/** The branch an environment was deployed from last. */
function branchOf(app: AppDetail, environment: Environment) {
	const source = app.latest_deployments[environment]?.source;
	return source?.discriminator === 'git' ? source.data.branch : undefined;
}

/** Without what every address of a repository has in common, and never with a password in it. */
export const repositoryName = (url: string) =>
	bareUrl(url)
		.replace(/^[^/@]*@/, '')
		.replace(/\.git$/, '');

function Environments({ app }: { app: AppDetail }) {
	const { apps, common } = useTexts();
	const { page: text } = apps;
	const states = ENVIRONMENTS.flatMap((name) => {
		const last = app.latest_deployments[name];
		if (!last) return [];
		const outcome = deploymentOutcome(last.state);
		return (
			<Outcome key={name} outcome={outcome}>
				{text.line[outcome](common.environments[name], last.deployment_number)}
			</Outcome>
		);
	});
	return states.length > 0 ? states : <span className="text-muted">{text.never}</span>;
}

function Visit({ app, deployment }: { app: AppDetail; deployment?: DeploymentDetail }) {
	const { apps, common } = useTexts();
	const address = templateOfApp(app)?.noWebPage ? undefined : mainAddress(deployment);
	if (!address) return null;
	const name = bareUrl(address.url);
	return (
		<a
			href={address.url}
			target="_blank"
			rel="noopener"
			className={buttonStyles({ className: 'max-w-full min-w-0 gap-2.5' })}
		>
			<ArrowSquareOutIcon size={16} aria-hidden="true" className="shrink-0" />
			<span className="truncate">
				{address.isOwn ? `${apps.page.visit} ${name}` : apps.page.visitSite}
			</span>
			<span className="sr-only">
				{!address.isOwn && ` ${name}`}
				{common.newTab}
			</span>
		</a>
	);
}

/** Pages with a button of their own that matters more. */
const HAS_PRIMARY =
	/\/(edit(\/\w+)?|compose|deployments\/new|backups\/(new|upload|.+\/restore))\/$/;

function DeployMenu({ onProblem }: { onProblem: (text: string) => void }) {
	const { apps, common, actions } = useTexts();
	const { deploy: text } = apps;
	const { app, ask, setAsk } = useCurrentApp();
	const path = usePathname();
	const open = useOpenDeployment();
	const [isSending, setIsSending] = useState(false);
	const live = {
		production: useEnvironment(app, 'production').live,
		staging: useEnvironment(app, 'staging').live
	};

	const deployBranch = async (environment: Environment, branch: string) => {
		onProblem('');
		setIsSending(true);
		try {
			const body = { environment, git: { branch } };
			await open(await api<Deployment>('POST', `/apps/${app.id}/deployments`, body));
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			const code = error.fields['git.branch'] ?? error.code;
			onProblem(
				REFUSALS[code]
					? text.refusals[REFUSALS[code]]
					: code === 'offline'
						? actions.offline
						: actions.failed
			);
		}
		setIsSending(false);
	};

	const isPrimary = !ask && !HAS_PRIMARY.test(path);
	return (
		<Menu
			isWide
			label={text.title}
			groups={[
				[
					...ENVIRONMENTS.map((name) => {
						const branch = branchOf(app, name);
						if (!app.version_control || !branch) return undefined;
						return {
							icon: GitBranchIcon,
							label: text.latest(branch, common.environments[name].toLowerCase()),
							onSelect: () => void deployBranch(name, branch)
						};
					}),
					{
						icon: UploadSimpleIcon,
						label: app.version_control ? text.otherSource : text.fileOrArchive,
						href: `/apps/${app.id}/deployments/new/`
					}
				],
				ENVIRONMENTS.map((name) => {
					const deployment = live[name];
					return (
						deployment && {
							icon: ArrowsClockwiseIcon,
							label: text.redeployNumber(
								common.environments[name].toLowerCase(),
								deployment.deployment_number
							),
							onSelect: () => setAsk({ kind: 'redeploy', deployment })
						}
					);
				})
			]}
		>
			<Button
				variant={isPrimary ? 'primary' : 'secondary'}
				isLoading={isSending}
				loadingLabel={text.sending}
				icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
			>
				{text.title}
				<CaretDownIcon size={14} aria-hidden="true" />
			</Button>
		</Menu>
	);
}

/** What the server says about a branch, and the text for it. */
export const REFUSALS: Record<string, 'branch' | 'remote' | 'noGit'> = {
	git_branch_not_found: 'branch',
	git_remote_not_reachable: 'remote',
	version_control_not_configured: 'noGit'
};
