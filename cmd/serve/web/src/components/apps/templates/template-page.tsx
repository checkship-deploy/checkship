'use client';

import {
	ArrowUUpLeftIcon,
	ArrowsClockwiseIcon,
	HardDrivesIcon,
	KeyIcon,
	ListChecksIcon,
	PencilSimpleIcon,
	PlugsConnectedIcon,
	RocketLaunchIcon,
	SlidersHorizontalIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Address, NoTarget, TargetField } from '@/components/apps/fields';
import { TemplateLogo } from '@/components/apps/mark';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { Alert, DetailHeader, DetailSection } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { AddressNotice } from '@/components/targets/address-notice';
import { Button } from '@/components/ui/button';
import { CodeField } from '@/components/ui/code-field';
import { Fold } from '@/components/ui/fold';
import { IconButton } from '@/components/ui/icon-button';
import { LinkOut } from '@/components/ui/link-out';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { TextField } from '@/components/ui/text-field';
import { TickBox } from '@/components/ui/tick-box';
import { KeyRow, KeyValue, KeyValues } from '@/components/ui/value';
import { api, ApiError } from '@/lib/api';
import { firstTarget, nameProblem, namesOn, takenIn, usableTargets } from '@/lib/app-form';
import type { AppDetail, NewApp } from '@/lib/app-queries';
import { appUrl, isSecureContextUrl } from '@/lib/app-url';
import { composeProblem } from '@/lib/compose';
import type { App, Deployment, Environment, Target } from '@/lib/queries';
import { parseAddress } from '@/lib/targets';
import type { Template, TemplateField } from '@/lib/templates/types';
import {
	blockingFields,
	connectionUrl,
	credentialValue,
	derivedValue,
	fieldProblem,
	freeName,
	hasWebPage,
	initialValues,
	inputFields,
	internalHost,
	newSecret,
	resolveVars,
	secretOf
} from '@/lib/templates/values';
import { useTexts } from '@/lib/texts';
import { useTemplateTexts } from '@/lib/texts/templates';
import { useSubmit, type Problems } from '@/lib/use-submit';

type TemplatePageProps = { template: Template; apps: App[]; targets: Target[] };

/** What a template needs, what it fills in itself, and one button that deploys it. */
export function TemplatePage({ template, apps, targets: all }: TemplatePageProps) {
	const { apps: words, common } = useTexts();
	const text = words.templates;
	const read = useTemplateTexts();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const targets = usableTargets(all);

	const [place, setPlace] = useState(() => firstTarget(targets));
	// Deployed once already: the next free name, not an error.
	const [name, setName] = useState(() => freeName(template.id, namesOn(apps, place)));
	const [values, setValues] = useState(() => initialValues(template));
	const [compose, setCompose] = useState(template.compose);
	const [isOpen, setIsOpen] = useState(false);
	/** Fields that were left, so their problems can show before Deploy. */
	const [left, setLeft] = useState<Set<string>>(new Set());

	const target = targets.find(({ id }) => id === place);
	const typed = name.trim();
	const url = appUrl(target?.url, typed || template.id);
	const inputs = inputFields(template, url);
	const generated = template.fields.filter(({ kind }) => kind === 'generated');
	const derived = url ? template.fields.filter(({ kind }) => kind === 'derived') : [];
	const optional = template.fields.filter(({ kind }) => kind === 'optional');
	const isInsecure = template.needsSecureContext && url && !isSecureContextUrl(url);
	const host = internalHost(template, typed || template.id);
	const connection = connectionUrl(template, values, host);

	const wrongName = nameProblem(typed);
	const takenAt = takenIn(apps, typed, { production: place, staging: place });
	const nameText = wrongName
		? words.create.problems[wrongName]
		: takenAt && words.create.problems.taken(target?.name ?? '');
	const wrongFile = composeProblem(compose);

	const fieldText = (field: TemplateField): string | undefined => {
		const value = values[field.key];
		if (field.kind === 'derived' && value?.trim() && !parseAddress(value)) {
			return text.problems.address;
		}
		const found = fieldProblem(field, value);
		return found === 'tooShort'
			? text.problems.tooShort(field.minLength ?? 0)
			: found && text.problems[found];
	};

	const blocking = blockingFields(template, values, url);
	const empty = blocking.filter(({ key }) => !values[key]?.trim()).length;
	const reason = nameText
		? text.reasons.name
		: empty > 0
			? text.reasons.empty(empty)
			: inputs.some(fieldText)
				? text.reasons.wrong
				: wrongFile && text.reasons.compose;

	const { problems, isBusy, submit, forget } = useSubmit<string>({
		check: () => {
			const found: Problems<string> = {};
			if (nameText) found.name = nameText;
			for (const field of inputs) {
				const problem = fieldText(field);
				if (problem) found[field.key] = problem;
			}
			if (wrongFile) {
				found.compose = words.compose.problems[wrongFile];
				setIsOpen(true);
			}
			return found;
		},
		send: async () => {
			// Staging has its own address, and values made from the one of production would lead there.
			const environment = (which: Environment) => {
				const vars = resolveVars(template, values, appUrl(target?.url, typed, which));
				return { target: place, vars: Object.keys(vars).length > 0 ? vars : undefined };
			};
			const body: NewApp = {
				name: typed,
				production: environment('production'),
				staging: environment('staging')
			};
			const app = await api<AppDetail>('POST', '/apps', body);
			const page = `/apps/${app.id}/`;
			let next = page;
			try {
				const { deployment_number } = await api<Deployment>('POST', `/apps/${app.id}/deployments`, {
					environment: 'production',
					raw: compose
				});
				next = `${page}deployments/${deployment_number}/`;
			} catch (error) {
				if (!(error instanceof ApiError)) throw error;
				// The application is there: it opens, and says what is left to do.
				note(text.notQueued(app.name), page);
			}
			await client.invalidateQueries({ queryKey: ['apps'] });
			router.push(next);
		},
		explain: (error) => {
			const { fields } = error;
			if (fields['production.target'] === 'app_name_already_taken') {
				return { name: words.create.problems.taken(target?.name ?? '') };
			}
			if (fields.name) return { name: words.create.problems.badName };
			return { form: notSaved(error) };
		}
	});

	const change = (key: string, value: string) => {
		setValues({ ...values, [key]: value });
		forget(key);
	};

	return (
		<>
			<DetailHeader
				title={template.name}
				mark={<TemplateLogo template={template} size={32} />}
				actions={
					<>
						<LinkOut href={template.website}>{text.website}</LinkOut>
						<LinkOut href={template.docs}>Documentation</LinkOut>
					</>
				}
			>
				<p>{read(template.description)}</p>
				<p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
					<span>{text.categories[template.category]}</span>
					<code className="font-mono [overflow-wrap:anywhere]">{template.image}</code>
				</p>
			</DetailHeader>
			{targets.length === 0 && <NoTarget />}
			{hasWebPage(template) && <AddressNotice target={target} />}
			<form noValidate onSubmit={submit}>
				<DetailSection icon={HardDrivesIcon} title={text.where}>
					<div className="grid max-w-xl gap-5">
						<TextField
							id="template-name"
							label={words.create.name}
							autoComplete="off"
							autoCapitalize="none"
							spellCheck={false}
							value={name}
							problem={problems.name ?? nameText}
							onChange={(event) => {
								setName(event.target.value);
								forget('name');
							}}
						/>
						{targets.length > 0 && (
							<>
								<TargetField
									id="template-target"
									label={words.target}
									targets={targets}
									value={place}
									onChange={(target) => {
										setPlace(target);
										forget('name');
									}}
								/>
								<p>
									{hasWebPage(template) ? (
										<>
											<span className="text-muted">{text.willBeAt}</span>{' '}
											<Address target={target} name={typed} />
										</>
									) : (
										<span className="text-muted">{text.noPage}</span>
									)}
								</p>
							</>
						)}
					</div>
				</DetailSection>
				{isInsecure && (
					<Alert>
						<Notice kind="warning">
							<Rich>{text.needsHttps(template.name)}</Rich>
						</Notice>
					</Alert>
				)}
				{inputs.length > 0 && (
					<DetailSection
						icon={PencilSimpleIcon}
						title={text.fill}
						end={<span className="text-sm text-muted">{text.firstStart(template.name)}</span>}
					>
						<div className="grid max-w-xl gap-5">
							{inputs.map((field) => {
								const isAddress = field.kind === 'derived';
								const input = (
									<TextField
										id={`template-${field.key}`}
										type={field.email ? 'email' : 'text'}
										label={read(field.label)}
										placeholder={isAddress ? 'https://' : undefined}
										hint={isAddress ? text.ownProxy : field.help && read(field.help)}
										autoComplete="off"
										autoCapitalize="none"
										spellCheck={false}
										value={values[field.key] ?? ''}
										problem={problems[field.key] ?? (left.has(field.key) && fieldText(field))}
										onChange={(event) => change(field.key, event.target.value)}
										onBlur={() =>
											values[field.key]?.trim() && setLeft(new Set(left).add(field.key))
										}
									/>
								);
								if (!field.secret) return <div key={field.key}>{input}</div>;
								return (
									<div key={field.key} className="flex items-start gap-3">
										<div className="min-w-0 flex-1">{input}</div>
										<Button
											icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
											onClick={() => change(field.key, newSecret(field))}
											className="mt-7.25"
										>
											{text.generate}
										</Button>
									</div>
								);
							})}
						</div>
					</DetailSection>
				)}
				{(generated.length > 0 || derived.length > 0 || optional.length > 0) && (
					<DetailSection
						icon={SlidersHorizontalIcon}
						title={text.filled}
						end={<span className="text-sm text-muted">{text.asVariables}</span>}
					>
						<div className="grid gap-4">
							{generated.length + derived.length > 0 && (
								<KeyValues>
									{derived.map((field) => (
										<KeyValue
											key={field.key}
											name={read(field.label)}
											value={derivedValue(field, url) ?? ''}
										/>
									))}
									{generated.map((field) => (
										<KeyValue
											key={field.key}
											isSecret
											name={read(field.label)}
											value={secretOf(field, values[field.key])}
											more={
												<IconButton
													label={text.generateAgain(read(field.label))}
													tooltip={text.generate}
													icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
													onClick={() => change(field.key, newSecret(field))}
												/>
											}
										/>
									))}
								</KeyValues>
							)}
							{optional.map((field) => (
								<TickBox
									key={field.key}
									label={read(field.label)}
									hint={field.help && read(field.help)}
									isTicked={values[field.key] === 'true'}
									onChange={(isTicked) => change(field.key, String(isTicked))}
								/>
							))}
						</div>
					</DetailSection>
				)}
				{template.credentials && template.credentials.length > 0 && (
					<DetailSection icon={KeyIcon} title={text.signIn}>
						<KeyValues>
							{template.credentials.map((credential) => {
								const value = credentialValue(template, credential, values, url);
								return value ? (
									<KeyValue
										key={credential.label}
										name={read(credential.label)}
										value={value}
										isSecret={credential.secret}
									/>
								) : (
									<KeyRow key={credential.label} name={read(credential.label)}>
										<span className="text-muted">{text.typedAbove}</span>
									</KeyRow>
								);
							})}
						</KeyValues>
						<p className="mt-4 max-w-[65ch] text-sm text-muted">
							{text.findAgain} {template.firstStartOnly && text.onlyFirst(template.name)}
						</p>
					</DetailSection>
				)}
				{template.connect && (
					<DetailSection icon={PlugsConnectedIcon} title={text.connect}>
						<KeyValues>
							<KeyValue name={text.address} value={`${host}:${template.connect.port}`} />
							{connection && (
								<KeyValue
									name={text.connection}
									value={connection}
									isSecret={/\{(?!host\})/.test(template.connect.url ?? '')}
								/>
							)}
						</KeyValues>
						{target && <p className="mt-4 text-sm text-muted">{text.connectHint(target.name)}</p>}
					</DetailSection>
				)}
				<DetailSection label={text.compose}>
					<Fold
						title={text.compose}
						note={compose !== template.compose && text.edited}
						isOpen={isOpen}
						onToggle={setIsOpen}
						className="-my-3"
					>
						<CodeField
							id="template-compose"
							label={text.sent}
							language="yaml"
							rows={12}
							value={compose}
							problem={problems.compose ?? (wrongFile && words.compose.problems[wrongFile])}
							onChange={(file) => {
								setCompose(file);
								forget('compose');
							}}
						/>
						{compose !== template.compose && (
							<Button
								size="compact"
								icon={<ArrowUUpLeftIcon size={16} aria-hidden="true" />}
								onClick={() => {
									setCompose(template.compose);
									forget('compose');
								}}
								className="justify-self-start"
							>
								{text.restore}
							</Button>
						)}
					</Fold>
				</DetailSection>
				<DetailSection icon={ListChecksIcon} title={text.after}>
					<p className="max-w-[65ch]">{read(template.after)}</p>
				</DetailSection>
				<div className="relative grid gap-4 border-b border-line px-(--gutter) py-5">
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
						<Button
							type="submit"
							variant="primary"
							icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							isDisabled={targets.length === 0}
							loadingLabel={common.creating}
						>
							{text.deploy}
						</Button>
						<p role="status" className="text-sm text-muted">
							{targets.length > 0 && reason}
						</p>
					</div>
					<p className="text-sm text-muted">{text.logo(template.logoCredit)}</p>
					<EdgeMark />
				</div>
			</form>
		</>
	);
}
