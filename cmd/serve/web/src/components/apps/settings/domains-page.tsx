'use client';

import {
	ArrowsClockwiseIcon,
	CloudIcon,
	GlobeIcon,
	ListNumbersIcon,
	PlugsIcon,
	PlusIcon,
	TrashIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { useCurrentApp, useOpenDeployment } from '@/components/apps/current-app';
import { environmentOf } from '@/components/apps/environment';
import { useNotSaved } from '@/components/apps/not-saved';
import { Alert, DetailSection, FoldSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { CopyButton } from '@/components/ui/copy-button';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { Steps } from '@/components/ui/steps';
import { aboutField, FIELD } from '@/components/ui/text-field';
import { ApiError } from '@/lib/api';
import {
	useDomainsCheck,
	useEnvironment,
	type DomainsByService,
	type DomainsCheck
} from '@/lib/app-queries';
import { webServices } from '@/lib/app-state';
import { appUrl } from '@/lib/app-url';
import { cn } from '@/lib/cn';
import {
	domainProblem,
	filled,
	refusedDomains,
	serviceProblem,
	webAddress,
	type Refusal
} from '@/lib/domains';
import {
	STATES,
	domainStates,
	notReady,
	parseHostname,
	recordsFor,
	unicodeOf,
	type DomainState as State
} from '@/lib/hostname';
import { useCloudflare, type Environment } from '@/lib/queries';
import { parseAddress } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { CloudflareSetup } from './cloudflare-setup';
import { DomainState, Propagating, useDomainHint } from './domain-state';
import { SaveBar } from './save-bar';
import { SubHeader } from './sub-header';
import { useSaveEnvironment } from './use-save';

export function DomainsPage() {
	const { apps, common } = useTexts();
	const text = apps.domainsPage;
	const { app } = useCurrentApp();
	const environment = environmentOf(useSearchParams()) ?? 'production';
	const { target } = app[environment];
	return (
		<>
			<SubHeader title={text.title(common.environments[environment].toLowerCase())}>
				{text.what}
			</SubHeader>
			{target.url ? (
				<Domains key={environment} environment={environment} />
			) : (
				<DetailSection icon={PlugsIcon} title={text.ownProxy.title}>
					<p className="mb-5 max-w-[65ch]">
						<Rich>{text.ownProxy.reason(target.name ?? '')}</Rich>
					</p>
					<ButtonLink href={`/targets/${target.id}/`} size="compact">
						{text.ownProxy.open}
					</ButtonLink>
				</DetailSection>
			)}
		</>
	);
}

/** States where a record has to be made. */
const NEEDS_RECORD: State['key'][] = [
	'unchecked',
	'no_record',
	'points_elsewhere',
	'points_partly'
];

function Domains({ environment }: { environment: Environment }) {
	const { apps, common } = useTexts();
	const text = apps.domainsPage;
	const { app } = useCurrentApp();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const openDeployment = useOpenDeployment();
	const save = useSaveEnvironment(environment);

	const { target } = app[environment];
	const saved = app[environment].domains ?? {};
	const others = app[environment === 'production' ? 'staging' : 'production'].domains ?? {};
	const [domains, setDomains] = useState<DomainsByService>(saved);
	const [extra, setExtra] = useState<string[]>([]);
	const [removed, setRemoved] = useState<string>();
	const [refused, setRefused] = useState<Record<string, Refusal>>({});
	const [wantsCloudflare, setWantsCloudflare] = useState<boolean>();
	/** New domains that Let's Encrypt would refuse if they were saved now. */
	const [early, setEarly] = useState<string[]>([]);

	const { data: cloudflare } = useCloudflare(target.id, true);

	// What failed may not say what it was made of, so the one that runs goes first.
	const { last, live } = useEnvironment(app, environment);
	const shown = webServices(live).length > 0 ? live : last;
	const known = webServices(shown);
	const services = [...new Set([...known, ...extra, ...Object.keys(domains)])];
	const names = Object.values(domains).flat();
	const check = useDomainsCheck(app.id, environment, names, true);
	const isChanged = JSON.stringify(filled(domains)) !== JSON.stringify(filled(saved));
	const statusOf = (hostname: string) =>
		check.data?.domains.find((one) => one.hostname === hostname);
	const statesOf = (hostname: string) =>
		domainStates(statusOf(hostname), check.data?.https ?? false);
	const hasCloudflare =
		names.length > 0 &&
		(wantsCloudflare ??
			(cloudflare?.connected || check.data?.domains.some(({ cloudflare_dns }) => cloudflare_dns)));

	/** Where a service answers without a domain of its own. */
	const addressOf = (name: string) => {
		const service = shown?.state.services?.find((one) => one.name === name);
		return service ? webAddress(service) : undefined;
	};
	const standard =
		check.data?.expected.host ||
		parseAddress(appUrl(target.url, app.name, environment) ?? '')?.host;
	const records = names.length
		? services.flatMap((service) =>
				(domains[service] ?? [])
					.filter((name) => statesOf(name).some(({ key }) => NEEDS_RECORD.includes(key)))
					.flatMap((name) =>
						recordsFor(
							name,
							addressOf(service)?.host ?? standard ?? '',
							check.data?.expected.addresses ?? []
						)
					)
			)
		: [];

	const change = (service: string, list: string[]) => {
		setDomains({ ...domains, [service]: list });
		setProblems({});
		setEarly([]);
	};
	const drop = (service: string, hostname: string) => {
		change(
			service,
			domains[service].filter((one) => one !== hostname)
		);
		setRemoved(saved[service]?.includes(hostname) ? hostname : undefined);
		setRefused((all) =>
			Object.fromEntries(Object.entries(all).filter(([name]) => name !== hostname))
		);
	};

	const send = () => {
		setRefused({});
		return save({ domains: filled(domains) });
	};
	/** Shows what the server refused, each under its domain. */
	const explain = (error: ApiError) => {
		const sent = filled(domains);
		const { '': whole, ...found } = refusedDomains(error, environment, sent, others);
		setRefused(found);
		const count = Object.keys(found).length;
		if (count > 0) return text.refused(count);
		return whole ? text.problems[whole.problem] : notSaved(error);
	};

	const finish = async () => {
		const deployment = await send();
		if (deployment) return openDeployment(deployment);
		const settings = `/apps/${app.id}/edit/`;
		note(apps.settings.saved, settings);
		router.push(settings);
	};
	const { problems, setProblems, isBusy, submit } = useSubmit<never>({
		check: () => ({}),
		send: async () => {
			// A name added a moment ago can still be on its way.
			const { data } = names.every(statusOf)
				? check
				: await check.refetch({ cancelRefetch: false });
			const found = data ? notReady(data).filter((name) => names.includes(name)) : [];
			if (found.length > 0) return setEarly(found);
			return finish();
		},
		explain: (error) => ({ form: explain(error) })
	});

	const checkAgain = (
		<Button
			size="compact"
			icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
			isLoading={check.isFetching}
			loadingLabel={text.checking}
			onClick={() => void check.refetch()}
		>
			{text.checkAgain}
		</Button>
	);

	return (
		<>
			<DetailSection icon={GlobeIcon} title={text.which} end={names.length > 0 && checkAgain}>
				<div className="grid gap-5">
					{known.length === 0 && <Notice kind="warning">{text.neverDeployed}</Notice>}
					{check.isError && !check.isFetching && <Notice kind="warning">{text.checkFailed}</Notice>}
				</div>
				<div className={cn('-mb-5', (known.length === 0 || check.isError) && 'mt-5')}>
					{services.map((service, index) => {
						const address = known.includes(service) ? addressOf(service) : undefined;
						return (
							<ServiceRow
								key={service}
								name={service}
								note={
									address ? (
										<>
											{address.port && text.port(address.port)}{' '}
											<span className="[overflow-wrap:anywhere]">{address.host}</span>
											{index === 0 && services.length > 1 && (
												<span className="block">{text.main}</span>
											)}
										</>
									) : (
										text.notDeployed
									)
								}
							>
								{domains[service]?.length > 0 && (
									<ul className="grid">
										{domains[service].map((hostname, place) => (
											<Domain
												key={hostname}
												hostname={hostname}
												isMain={index === 0 && place === 0}
												refusal={refused[hostname]}
												check={check.data}
												isChecking={check.isFetching && !statusOf(hostname)}
												hasRecords={!hasCloudflare}
												onRemove={() => drop(service, hostname)}
											/>
										))}
									</ul>
								)}
								<Adder
									id={`domain-${service}`}
									label={text.addTo(service)}
									placeholder="shop.example.com"
									button={text.add}
									problemOf={(typed) => {
										const host = parseAddress(target.url ?? '')?.host;
										const wrong = domainProblem(typed, service, domains, host, others);
										return wrong && text.problems[wrong];
									}}
									onAdd={(typed) => {
										const parsed = parseHostname(typed);
										if (!('value' in parsed)) return;
										change(service, [...(domains[service] ?? []), parsed.value]);
										setRemoved(undefined);
									}}
								/>
							</ServiceRow>
						);
					})}
					<ServiceRow name={text.other} note={text.otherHint}>
						<Adder
							id="other-service"
							label={text.otherName}
							placeholder="admin"
							button={text.addService}
							problemOf={(typed) => {
								const wrong = serviceProblem(typed.trim(), services);
								return wrong && text.serviceProblems[wrong];
							}}
							onAdd={(typed) => {
								flushSync(() => setExtra([...extra, typed.trim()]));
								document.getElementById(`domain-${typed.trim()}`)?.focus();
							}}
						/>
					</ServiceRow>
				</div>
				{removed && (
					<p role="status" className="mt-5 flex max-w-[75ch] gap-2.5">
						<TrashIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
						<span>
							<Rich>{text.removed(unicodeOf(removed))}</Rich>
						</span>
					</p>
				)}
			</DetailSection>
			{records.length > 0 && !hasCloudflare && (
				<DetailSection
					icon={ListNumbersIcon}
					title={text.records.title}
					end={
						<Button
							size="compact"
							icon={<CloudIcon size={16} aria-hidden="true" />}
							onClick={() => setWantsCloudflare(true)}
						>
							{text.records.cloudflare}
						</Button>
					}
				>
					<Records records={records} />
					<p className="mt-5 max-w-[75ch] text-sm text-muted">{text.records.hint}</p>
				</DetailSection>
			)}
			{hasCloudflare && (
				<CloudflareSetup
					target={target}
					cloudflare={cloudflare}
					hostnames={names}
					onSave={async () => {
						setProblems({});
						try {
							if (isChanged) await send();
							return true;
						} catch (error) {
							if (!(error instanceof ApiError)) throw error;
							setProblems({ form: explain(error) });
							return false;
						}
					}}
					onKeep={(hostname) => {
						const service = services.find((one) => domains[one]?.includes(hostname));
						if (service) drop(service, hostname);
						setRemoved(undefined);
					}}
					onDone={() => void check.refetch()}
					onClose={() => setWantsCloudflare(false)}
				/>
			)}
			<FoldSection title={text.how.title}>
				<Steps items={text.how.steps(common.environments[environment])} />
				<p className="mb-5 max-w-[75ch] text-muted">{text.how.fromHere}</p>
				<dl className="grid">
					{STATES.map((state) => (
						<div
							key={state.key}
							className="grid gap-x-6 gap-y-1 border-line py-2.5 not-first:border-t @min-[48rem]:grid-cols-[15rem_minmax(0,1fr)]"
						>
							<dt>
								<DomainState state={state} />
							</dt>
							<dd className="text-muted">{text.hints[state.key]}</dd>
						</div>
					))}
				</dl>
			</FoldSection>
			{problems.form && (
				<div ref={(alert) => alert?.scrollIntoView({ block: 'center' })}>
					<Alert>
						<Notice>
							<Rich>{problems.form}</Rich>
						</Notice>
					</Alert>
				</div>
			)}
			<SaveBar
				save={last ? text.save : text.saveOnly}
				isQuiet={hasCloudflare}
				isBusy={isBusy}
				isDisabled={!isChanged}
				note={last && text.saving(common.environments[environment].toLowerCase())}
				question={
					early.length > 0 && (
						<Question
							text={<Rich>{text.early.question(early.map(unicodeOf))}</Rich>}
							confirm={text.early.confirm}
							confirming={common.saving}
							keep={text.early.keep}
							onConfirm={async () => {
								try {
									await finish();
								} catch (error) {
									if (!(error instanceof ApiError)) throw error;
									setEarly([]);
									setProblems({ form: explain(error) });
								}
							}}
							onCancel={() => setEarly([])}
						/>
					)
				}
				onSubmit={submit}
			/>
		</>
	);
}

type ServiceRowProps = { name: string; note: ReactNode; children: ReactNode };

/** A service on the left, and its domains beside it. */
const ServiceRow = ({ name, note, children }: ServiceRowProps) => (
	<div className="grid content-start gap-x-8 gap-y-3 border-line py-5 not-first:border-t first:pt-0 @min-[58rem]:grid-cols-[16rem_minmax(0,44rem)]">
		<div className="min-w-0">
			<h3 className="font-medium [overflow-wrap:anywhere]">{name}</h3>
			<div className="mt-0.5 text-sm text-muted">{note}</div>
		</div>
		<div className="grid min-w-0 content-start gap-3">{children}</div>
	</div>
);

type DomainProps = {
	hostname: string;
	isMain: boolean;
	refusal?: Refusal;
	check?: DomainsCheck;
	isChecking: boolean;
	/** The records to create are on the page. */
	hasRecords: boolean;
	onRemove: () => void;
};

function Domain(props: DomainProps) {
	const { hostname, isMain, refusal, check, isChecking, hasRecords, onRemove } = props;
	const text = useTexts().apps.domainsPage;
	const hintOf = useDomainHint();
	const status = check?.domains.find((one) => one.hostname === hostname);
	const states = domainStates(status, check?.https ?? false);
	const readable = unicodeOf(hostname);
	const hints = states
		.filter(({ key }) => hasRecords || key === 'points_partly' || !NEEDS_RECORD.includes(key))
		.map((state) => hintOf(state, status, check?.expected.addresses ?? []))
		.filter(Boolean);
	return (
		<li className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b border-line py-2 @min-[40rem]:grid-cols-[minmax(0,1fr)_auto_auto]">
			<div className="min-w-0">
				<p className="flex flex-wrap items-baseline gap-x-3">
					<span className="font-medium [overflow-wrap:anywhere]">{readable}</span>
					{isMain && <span className="text-sm text-muted">{text.mainDomain}</span>}
				</p>
				{readable !== hostname && (
					<code className="font-mono text-sm text-muted [overflow-wrap:anywhere]">{hostname}</code>
				)}
				{refusal ? (
					<p className="mt-0.5 flex gap-2 text-sm text-danger">
						<XCircleIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
						{refusal.app ? text.usedBy(refusal.app) : text.problems[refusal.problem]}
					</p>
				) : (
					!isChecking &&
					hints.map((hint) => (
						<p key={hint} className="mt-0.5 text-sm text-muted">
							{hint}
						</p>
					))
				)}
				{!refusal && Boolean(status?.propagating) && (
					<p className="mt-0.5 text-sm text-muted">
						<Propagating seconds={status?.propagating ?? 0} />
					</p>
				)}
			</div>
			<div className="grid gap-1 @max-[40rem]:col-start-1 @max-[40rem]:row-start-2">
				{isChecking ? (
					<span className="flex items-center gap-2">
						<DotMatrixLoader />
						{text.checking}
					</span>
				) : (
					states.map((state) => <DomainState key={state.key} state={state} />)
				)}
			</div>
			<span className="@max-[40rem]:col-start-2 @max-[40rem]:row-span-2 @max-[40rem]:row-start-1">
				<IconButton
					label={text.remove(readable)}
					icon={<TrashIcon size={16} aria-hidden="true" />}
					onClick={onRemove}
				/>
			</span>
		</li>
	);
}

type AdderProps = {
	id: string;
	/** Only read out: the row says it. */
	label: string;
	placeholder: string;
	button: string;
	problemOf: (typed: string) => string | undefined;
	onAdd: (typed: string) => void;
};

/** One field that adds to a list. */
function Adder({ id, label, placeholder, button, problemOf, onAdd }: AdderProps) {
	const field = useRef<HTMLInputElement>(null);
	const [typed, setTyped] = useState('');
	const [problem, setProblem] = useState<string>();
	const add = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const wrong = problemOf(typed);
		setProblem(wrong);
		field.current?.focus();
		if (wrong) return;
		setTyped('');
		onAdd(typed);
	};
	return (
		<form noValidate onSubmit={add} className="grid gap-2">
			<label htmlFor={id} className="sr-only">
				{label}
			</label>
			<div className="flex gap-2">
				<input
					ref={field}
					{...aboutField(id, problem, undefined)}
					className={cn(FIELD, 'h-11 min-w-0 flex-1 px-3')}
					placeholder={placeholder}
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					value={typed}
					onChange={(event) => {
						setTyped(event.target.value);
						setProblem(undefined);
					}}
				/>
				<Button type="submit" icon={<PlusIcon size={16} aria-hidden="true" />}>
					{button}
				</Button>
			</div>
			{problem && (
				<p id={`${id}-problem`} role="alert" className="flex gap-2 text-sm text-danger">
					<WarningIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
					{problem}
				</p>
			)}
		</form>
	);
}

/** What to create, with a button that copies each value. */
function Records({ records }: { records: ReturnType<typeof recordsFor> }) {
	const { apps, common } = useTexts();
	const text = apps.domainsPage.records;
	const cell = 'border-b border-line py-2 pr-4 align-middle';
	const head = 'h-9 border-b border-line pr-4 text-left text-sm font-normal text-muted';
	return (
		<table className="w-full max-w-4xl border-separate border-spacing-0 @max-[40rem]:block">
			<thead className="@max-[40rem]:sr-only">
				<tr>
					<th scope="col" className={head}>
						{text.name}
					</th>
					<th scope="col" className={cn(head, 'w-24')}>
						{text.type}
					</th>
					<th scope="col" className={head}>
						{text.value}
					</th>
					<th scope="col" className={cn(head, 'w-11 pr-0')}>
						<span className="sr-only">{text.copy}</span>
					</th>
				</tr>
			</thead>
			<tbody className="@max-[40rem]:block">
				{records.map(({ hostname, type, value }) => (
					<tr
						key={hostname + type + value}
						className="[overflow-wrap:anywhere] @max-[40rem]:grid @max-[40rem]:grid-cols-[5rem_minmax(0,1fr)_auto] @max-[40rem]:items-center @max-[40rem]:border-b @max-[40rem]:border-line @max-[40rem]:py-2 @max-[40rem]:[&>td]:border-0 @max-[40rem]:[&>td]:py-0"
					>
						<td className={cn(cell, 'font-mono text-sm @max-[40rem]:col-span-3')}>{hostname}</td>
						<td className={cell}>{type}</td>
						<td className={cn(cell, value && 'font-mono text-sm')}>{value || text.unknown}</td>
						<td className={cn(cell, 'pr-0')}>
							{value && (
								<CopyButton label={common.copyThis(text.copyThis(type, hostname))} value={value} />
							)}
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
