'use client';

import {
	ArrowSquareOutIcon,
	ArrowsClockwiseIcon,
	CheckCircleIcon,
	CloudIcon,
	HourglassIcon,
	ListNumbersIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { SectionLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Cards } from '@/components/ui/cards';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { Fold } from '@/components/ui/fold';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { StepNumber, Steps } from '@/components/ui/steps';
import { PasswordField } from '@/components/ui/text-field';
import { Copyable, KeyRow, Site } from '@/components/ui/value';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import {
	CLOUDFLARE_PERMISSIONS,
	TOKEN_PAGE,
	cloudflareTokenLink,
	defaultWay,
	liveDomain,
	looksLikeCloudflareToken,
	tasksOf,
	type CloudflareConflict,
	type CloudflareSetup as Setup,
	type CloudflareWay
} from '@/lib/cloudflare';
import type { AppTarget, Cloudflare } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** For a long label, which takes two lines on a phone. */
const WRAPS =
	'h-auto min-h-9 py-1.5 whitespace-normal pointer-coarse:h-auto pointer-coarse:min-h-11';

type CloudflareSetupProps = {
	target: AppTarget;
	/** Undefined while it loads. */
	cloudflare?: Cloudflare;
	hostnames: string[];
	/** Saves the domains. False when that was refused. */
	onSave: () => Promise<boolean>;
	/** Someone wants the record that is there, not the domain here. */
	onKeep: (hostname: string) => void;
	onDone: () => void;
	onClose: () => void;
};

/** What went wrong. With a permission, the token exists but may do too little. */
type Problem = { code: string; permission?: string; answer?: string };

function problemOf({ code, fields, detail }: ApiError): Problem {
	// About the token itself the answer is one level deeper.
	const about = (fields.token ? (detail.token as { detail?: object }).detail : detail) ?? {};
	const { permission, cloudflare } = about as { permission?: string; cloudflare?: string };
	// The server writes them as Cloudflare does: "DNS · Edit".
	const name = permission?.replace(' · ', ': ');
	return { code: fields.token ?? code, permission: name, answer: cloudflare };
}

/** Three steps: a token, the way visitors take, and what checkship did on Cloudflare. */
export function CloudflareSetup(props: CloudflareSetupProps) {
	const { target, cloudflare, hostnames, onSave, onKeep, onDone, onClose } = props;
	const { cloudflare: text } = useTexts().apps;
	const client = useQueryClient();
	const note = useNote();
	const [isReplacing, setIsReplacing] = useState(false);
	const [chosen, setChosen] = useState<CloudflareWay>();
	/** The domains that wait for an answer, or all of them. */
	const [running, setRunning] = useState<string>();
	const [result, setResult] = useState<Setup>();
	const [fixed, setFixed] = useState<string[]>([]);
	const [problem, setProblem] = useState<Problem>();

	const isPublic = Boolean(target.url?.startsWith('https:'));
	const way = chosen ?? defaultWay(cloudflare, isPublic);
	const isConnected = Boolean(cloudflare?.connected) && !isReplacing;
	const conflicts = (result?.conflicts ?? []).filter(({ hostname }) =>
		hostnames.includes(hostname)
	);
	const isDone = Boolean(result) && conflicts.length === 0;
	const step = !isConnected ? 1 : running === 'all' ? 3 : isDone ? 4 : 2;
	const live = isDone && result ? liveDomain(result) : undefined;

	const setUp = async (which: string, replace: string[] = []) => {
		setRunning(which);
		setProblem(undefined);
		try {
			if (!(await onSave())) return;
			const before = conflicts.map(({ hostname }) => hostname);
			const answer = await api<Setup>('POST', `/targets/${target.id}/cloudflare/setup`, {
				mode: way,
				replace
			});
			const now = answer.conflicts.map(({ hostname }) => hostname);
			setResult(answer);
			setFixed([...fixed, ...before.filter((one) => !now.includes(one))]);
			client.setQueryData(['cloudflare', target.id], answer.status);
			onDone();
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			setProblem(problemOf(error));
			// The token may have turned out to be unable to make a tunnel.
			await client.invalidateQueries({ queryKey: ['cloudflare', target.id] });
		} finally {
			setRunning(undefined);
		}
	};

	const outside = result && result.outside.length > 0 && (
		<Notice kind="warning">
			<Rich>{text.outside(result.outside.join(', '))}</Rich>
		</Notice>
	);
	const small = 'text-sm text-muted';
	const link = 'text-foreground underline underline-offset-4 pointer-coarse:min-h-11';

	return (
		<DetailSection
			icon={CloudIcon}
			title={text.title}
			end={
				step < 3 && (
					<Button size="compact" onClick={onClose}>
						{text.myself}
					</Button>
				)
			}
		>
			{!cloudflare ? (
				<SectionLoader label={text.title} />
			) : (
				<ol className="grid max-w-3xl">
					<Step number={1} step={step} title={text.give}>
						{step === 1 ? (
							<Token
								target={target}
								onConnected={() => {
									setIsReplacing(false);
									setChosen(undefined);
									setResult(undefined);
									setProblem(undefined);
								}}
								onKeep={isReplacing ? () => setIsReplacing(false) : undefined}
							/>
						) : (
							<p className="text-muted">
								{text.connected(cloudflare.account_name ?? '', cloudflare.zones.join(', '))}{' '}
								<button type="button" className={link} onClick={() => setIsReplacing(true)}>
									{text.anotherToken}
								</button>
							</p>
						)}
					</Step>
					<Step number={2} step={step} title={text.way}>
						{step === 2 && (
							<>
								{outside}
								{problem && <Problem problem={problem} />}
								<Cards
									name="cloudflare-way"
									label={text.way}
									value={way}
									onChange={setChosen}
									className="@min-[40rem]:grid-cols-2"
									options={[
										{
											value: 'tunnel',
											icon: <CloudIcon size={20} weight="duotone" aria-hidden="true" />,
											title: isPublic ? text.tunnel : `${text.tunnel}, ${text.recommended}`,
											description: cloudflare.tunnel_allowed
												? text.tunnelHint
												: `${text.tunnelHint} ${text.tunnelNotAllowed}`
										},
										{
											value: 'dns',
											icon: <ListNumbersIcon size={20} weight="duotone" aria-hidden="true" />,
											title: isPublic ? `${text.dns}, ${text.recommended}` : text.dns,
											description: text.dnsHint
										}
									]}
								/>
								{conflicts.map((conflict) => (
									<Conflict
										key={conflict.hostname}
										conflict={conflict}
										account={cloudflare.account_id}
										isBusy={running === conflict.hostname}
										onReplace={() => void setUp(conflict.hostname, [conflict.hostname])}
										onCheck={() => void setUp(conflict.hostname)}
										onKeep={() => {
											onKeep(conflict.hostname);
											note(text.conflict.kept(conflict.hostname));
										}}
									/>
								))}
								{conflicts.length === 0 && (
									<>
										<p className={small}>{text.savesFirst}</p>
										<Button variant="primary" onClick={() => void setUp('all')}>
											{text.setUp}
										</Button>
									</>
								)}
							</>
						)}
						{step > 2 && (
							<p className="text-muted">
								{way === 'dns' ? text.withRecord : text.throughTunnel}{' '}
								{step === 4 && (
									<button type="button" className={link} onClick={() => setResult(undefined)}>
										{text.changeWay}
									</button>
								)}
							</p>
						)}
					</Step>
					<Step number={3} step={step} title={text.sets} isLast>
						{(step > 2 || result) && (
							<Tasks way={way} result={step === 3 ? undefined : result} isRunning={step === 3} />
						)}
						{step === 3 && (
							<p role="status" className={small}>
								{text.firstTime}
							</p>
						)}
						{fixed.length > 0 && step !== 3 && (
							<p role="status" className="flex gap-2.5">
								<CheckCircleIcon
									size={16}
									aria-hidden="true"
									className="mt-0.5 shrink-0 text-success"
								/>
								{text.inPlace(fixed.join(', '))}
							</p>
						)}
						{live && (
							<p role="status">
								<Site url={`https://${live}`} className="align-bottom font-medium" /> {text.live}
							</p>
						)}
						{step === 4 && outside}
					</Step>
				</ol>
			)}
		</DetailSection>
	);
}

type StepProps = {
	number: number;
	/** The one that is open. */
	step: number;
	title: string;
	isLast?: boolean;
	children: ReactNode;
};

const Step = ({ number, step, title, isLast, children }: StepProps) => (
	<li
		className={cn(
			'relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-4',
			!isLast &&
				'pb-7 before:absolute before:top-7.5 before:bottom-1.5 before:left-[calc(0.75rem-1px)] before:border-l-2 before:border-line'
		)}
	>
		{step > number ? (
			<CheckCircleIcon size={24} aria-hidden="true" className="text-success" />
		) : (
			<StepNumber>{number}</StepNumber>
		)}
		<div className="grid justify-items-start gap-4 *:max-w-full">
			<h3 className={cn('min-h-6 font-medium', step !== number && 'text-muted')}>{title}</h3>
			{children}
		</div>
	</li>
);

const Outside = ({ href, children }: { href: string; children: ReactNode }) => {
	const { newTab } = useTexts().common;
	return (
		<ButtonLink
			isOutside
			href={href}
			target="_blank"
			rel="noopener"
			size="compact"
			className={WRAPS}
			icon={<ArrowSquareOutIcon size={16} className="shrink-0" aria-hidden="true" />}
		>
			{children}
			<span className="sr-only">{newTab}</span>
		</ButtonLink>
	);
};

type TokenProps = { target: AppTarget; onConnected: () => void; onKeep?: () => void };

function Token({ target, onConnected, onKeep }: TokenProps) {
	const { cloudflare: text } = useTexts().apps;
	const client = useQueryClient();
	const [token, setToken] = useState('');
	const [isBusy, setIsBusy] = useState(false);
	const [problem, setProblem] = useState<Problem>();
	const words = useProblemWords();

	const connect = async () => {
		if (isBusy) return;
		const typed = token.trim();
		if (!looksLikeCloudflareToken(typed)) {
			setProblem({ code: typed ? 'cloudflare_token_invalid' : 'empty' });
			document.getElementById('cloudflare-token')?.focus();
			return;
		}
		setIsBusy(true);
		setProblem(undefined);
		try {
			const status = await api<Cloudflare>('PUT', `/targets/${target.id}/cloudflare`, {
				token: typed
			});
			client.setQueryData(['cloudflare', target.id], status);
			onConnected();
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			setProblem(problemOf(error));
		}
		setIsBusy(false);
	};

	return (
		<form
			noValidate
			className="grid w-full justify-items-start gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				void connect();
			}}
		>
			<p className="text-muted">{text.giveHint}</p>
			<p className="text-sm text-muted">
				{CLOUDFLARE_PERMISSIONS.map(({ label }) => label).join(', ')}
			</p>
			<Outside href={cloudflareTokenLink(text.tokenName(target.name ?? ''))}>{text.open}</Outside>
			<div className="w-full max-w-lg">
				<PasswordField
					id="cloudflare-token"
					label={text.token}
					autoComplete="off"
					value={token}
					problem={problem && !problem.permission && words(problem)}
					hint={text.tokenHint}
					onChange={(event) => {
						setToken(event.target.value);
						setProblem(undefined);
					}}
				/>
			</div>
			{problem?.permission && <Problem problem={problem} />}
			<div className="flex flex-wrap gap-3">
				<Button type="submit" variant="primary" isLoading={isBusy} loadingLabel={text.connecting}>
					{text.connect}
				</Button>
				{onKeep && <Button onClick={onKeep}>{text.keepToken}</Button>}
			</div>
		</form>
	);
}

function useProblemWords() {
	const { apps, actions } = useTexts();
	const words: Record<string, string> = apps.cloudflare.problems;
	return ({ code }: Problem) =>
		words[code] ??
		(code === 'offline'
			? actions.offline
			: code === 'failed'
				? actions.failed
				: apps.notSaved.refused(code));
}

/** What went wrong, and for a permission that is missing, how to add it. */
function Problem({ problem }: { problem: Problem }) {
	const { cloudflare: text } = useTexts().apps;
	const words = useProblemWords();
	const { permission, answer } = problem;
	if (!permission) {
		return (
			<Notice>
				<Rich>{words(problem)}</Rich>
			</Notice>
		);
	}
	return (
		<div className="grid gap-4">
			<Notice>
				<Rich>{text.missing(permission)}</Rich> {answer && text.said(answer)}
			</Notice>
			<Steps
				items={[
					<Outside key="open" href={TOKEN_PAGE}>
						{text.fixToken.open}
					</Outside>,
					text.fixToken.add(permission),
					text.fixToken.retry
				]}
			/>
		</div>
	);
}

type TasksProps = { way: CloudflareWay; result?: Setup; isRunning: boolean };

function Tasks({ way, result, isRunning }: TasksProps) {
	const { tasks: names } = useTexts().apps.cloudflare;
	const tasks = result?.tasks ?? tasksOf(way).map((key) => ({ key, detail: '' }));
	return (
		<ul className="grid gap-2.5">
			{tasks.map(({ key, detail }, index) => (
				<li key={key} className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-2.5">
					<span className="mt-0.5 flex">
						{!isRunning ? (
							<CheckCircleIcon size={16} aria-hidden="true" className="text-success" />
						) : index === 0 ? (
							<DotMatrixLoader />
						) : (
							<HourglassIcon size={16} aria-hidden="true" className="text-muted" />
						)}
					</span>
					<span className={cn('[overflow-wrap:anywhere]', isRunning && index > 0 && 'text-muted')}>
						{names[key]} {detail && <span className="text-sm text-muted">{detail}</span>}
					</span>
				</li>
			))}
		</ul>
	);
}

type ConflictProps = {
	conflict: CloudflareConflict;
	account?: string;
	isBusy: boolean;
	onReplace: () => void;
	onCheck: () => void;
	onKeep: () => void;
};

/** A record that is in the way. checkship never replaces it without a yes. */
function Conflict({ conflict, account, isBusy, onReplace, onCheck, onKeep }: ConflictProps) {
	const { cloudflare } = useTexts().apps;
	const text = cloudflare.conflict;
	const { hostname, type, content, zone, reason, want } = conflict;
	const isReadOnly = reason === 'dns_edit';
	const [isOpen, setIsOpen] = useState(isReadOnly);
	const page = account
		? `https://dash.cloudflare.com/${account}/${zone}/dns/records`
		: 'https://dash.cloudflare.com/?to=/:account/:zone/dns/records';

	return (
		<div className="grid w-full gap-4 rounded-md border border-line p-4">
			<p role="alert" className="flex gap-2.5">
				<WarningIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
				<span className="min-w-0 [overflow-wrap:anywhere]">
					<Rich>
						{isReadOnly ? text.readOnly(hostname) : text.exists(hostname, `${type}, ${content}`)}
					</Rich>
				</span>
			</p>
			<div className="flex flex-wrap gap-3">
				{!isReadOnly && (
					<Button
						size="compact"
						variant="danger"
						isLoading={isBusy}
						loadingLabel={text.replacing}
						onClick={onReplace}
					>
						{text.replace}
					</Button>
				)}
				{type && (
					<Button size="compact" onClick={onKeep}>
						{text.keep}
					</Button>
				)}
			</div>
			<Fold
				title={isReadOnly ? text.onCloudflare : text.byHand}
				isOpen={isOpen}
				onToggle={setIsOpen}
			>
				<Steps
					items={[
						<Outside key="open" href={page}>
							{text.open(zone)}
						</Outside>,
						type && <Rich key="remove">{text.remove(type, want.name)}</Rich>,
						<div key="add" className="grid gap-3">
							{text.add}
							<dl className="grid gap-2">
								<KeyRow name="Type">{want.type}</KeyRow>
								<KeyRow name={cloudflare.recordName}>
									{want.name}{' '}
									{want.name === '@' && <span className="text-muted">{text.itself}</span>}
								</KeyRow>
								<KeyRow name={text.target}>
									<Copyable name={text.theTarget} value={want.content} />
								</KeyRow>
								<KeyRow name="Proxy">{want.proxied ? text.proxied : text.notProxied}</KeyRow>
								<KeyRow name="TTL">Auto</KeyRow>
							</dl>
						</div>,
						<Button
							key="check"
							size="compact"
							icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							loadingLabel={cloudflare.settingUp}
							onClick={onCheck}
							className={WRAPS}
						>
							{text.check}
						</Button>
					].filter(Boolean)}
				/>
			</Fold>
		</div>
	);
}
