'use client';

import {
	CheckCircleIcon,
	DesktopIcon,
	GlobeIcon,
	HardDrivesIcon,
	PlugsIcon,
	TagIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DraftYard } from '@/components/brand/yards';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Cards } from '@/components/ui/cards';
import { Checks } from '@/components/ui/checks';
import { Facts } from '@/components/ui/facts';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Target } from '@/lib/queries';
import {
	checkTarget,
	connection,
	dockerOf,
	openedAt,
	parseAddress,
	refusedFields,
	suggestAddress,
	addressFrom,
	type Draft,
	type TargetField
} from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { Address, draftOf, explained, Name, PrivateKey, UserAndPort } from './fields';

const STEPS: TargetField[][] = [['host', 'user', 'port', 'key'], ['url'], ['name']];
const LAST = STEPS.length - 1;

/** What most people would call it. */
const suggestName = ({ kind, host }: Draft) => {
	if (kind === 'local') return 'local';
	return /^[\d.]+$|:/.test(host.trim()) ? host.trim() : host.trim().split('.')[0];
};

export function NewTarget({ targets }: { targets: Target[] }) {
	const { targets: text, common, actions } = useTexts();
	const words = text.create;
	const client = useQueryClient();
	const router = useRouter();
	const [draft, setDraft] = useState(() => draftOf());
	const [step, setStep] = useState(0);
	const fields = useRef<HTMLDivElement>(null);
	const lastStep = useRef(step);
	const local = targets.find((target) => !connection(target));

	useEffect(() => {
		if (lastStep.current === step) return;
		lastStep.current = step;
		fields.current?.querySelector<HTMLElement>('input:checked, input:not([type=radio])')?.focus();
	}, [step]);

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<TargetField>({
		check: () => explained(checkTarget(draft, STEPS[step], targets), text.problems),
		send: async () => {
			if (step < LAST) {
				if (step === LAST - 1 && !draft.name) setDraft({ ...draft, name: suggestName(draft) });
				return setStep(step + 1);
			}
			const { id } = await api<Target>('POST', '/targets', {
				name: draft.name.trim(),
				url: draft.proxy === 'checkship' ? draft.url.trim() : undefined,
				docker: dockerOf(draft)
			});
			await client.invalidateQueries({ queryKey: ['targets'] });
			router.push(`/targets/${id}/`);
		},
		explain: (error) => {
			const refused = refusedFields(error.fields);
			const at = STEPS.findIndex((fields) => fields.some((field) => refused[field]));
			if (at >= 0) setStep(at);
			return explained(refused, text.problems);
		}
	});

	const goTo = (wanted: number) => {
		if (isBusy) return;
		setProblems({});
		setStep(wanted);
	};
	const props = {
		draft,
		problems,
		isBusy,
		onChange: (changes: Partial<Draft>) => {
			setDraft({ ...draft, ...changes });
			forget(...(Object.keys(changes) as TargetField[]));
		}
	};

	return (
		<>
			<DetailHeader title={text.newTarget}>{words.description}</DetailHeader>
			<Steps step={step} onStep={goTo} />
			<Halves asideLabel={words.soFar} aside={<SoFar draft={draft} step={step} />}>
				<form noValidate onSubmit={submit} className="grid gap-5">
					{problems.form && <Notice>{problems.form}</Notice>}
					<div ref={fields} className="grid gap-5">
						{step === 0 && (
							<>
								<Cards
									name="target-kind"
									label={text.server}
									value={draft.kind}
									onChange={(kind) => {
										setProblems({});
										setDraft({ ...draft, kind });
									}}
									options={[
										{
											value: 'ssh',
											icon: <HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />,
											title: words.remote[0],
											description: words.remote[1]
										},
										{
											value: 'local',
											icon: <DesktopIcon size={20} weight="duotone" aria-hidden="true" />,
											title: words.local[0],
											description: local ? words.localTaken(local.name) : words.local[1],
											isDisabled: Boolean(local)
										}
									]}
								/>
								{draft.kind === 'ssh' && (
									<>
										<TextField
											id="target-host"
											label={text.server}
											hint={words.hostHint}
											placeholder="server.example.com"
											autoComplete="off"
											autoCapitalize="none"
											spellCheck={false}
											value={draft.host}
											problem={problems.host}
											onChange={(event) => props.onChange({ host: event.target.value })}
										/>
										<UserAndPort {...props} />
										<PrivateKey {...props} />
									</>
								)}
							</>
						)}
						{step === 1 && (
							<Address
								{...props}
								suggestion={
									draft.kind === 'ssh' ? suggestAddress(draft.host) : addressFrom(openedAt())
								}
							/>
						)}
						{step === 2 && (
							<>
								<Name {...props} hint={words.nameHint} />
								<Checks
									items={[
										[PlugsIcon, words.then[0]],
										...(draft.proxy === 'checkship'
											? [[GlobeIcon, words.then[1]] as [Icon, string]]
											: []),
										[CheckCircleIcon, words.then[2]]
									]}
								/>
							</>
						)}
					</div>
					<div className="flex flex-wrap gap-3">
						<Button
							type="submit"
							variant="primary"
							isLoading={isBusy && step === LAST}
							loadingLabel={step === LAST ? common.creating : undefined}
						>
							{step === LAST ? words.submit : common.next}
						</Button>
						{step > 0 ? (
							<Button onClick={() => goTo(step - 1)}>{common.back}</Button>
						) : (
							<ButtonLink href="/targets/">{actions.cancel}</ButtonLink>
						)}
					</div>
				</form>
			</Halves>
		</>
	);
}

function Steps({ step, onStep }: { step: number; onStep: (step: number) => void }) {
	const { targets: text } = useTexts();
	const item =
		'-mb-px flex h-12 items-center gap-2 border-b-2 border-transparent text-muted tabular-nums transition-colors';
	return (
		<ol
			aria-label={text.create.steps}
			className="relative flex gap-5 border-b border-line px-(--gutter) md:gap-8"
		>
			{[
				{ label: text.server, icon: HardDrivesIcon },
				{ label: text.address, icon: GlobeIcon },
				{ label: text.name, icon: TagIcon }
			].map(({ label, icon: StepIcon }, index) => (
				<li key={label} aria-current={index === step ? 'step' : undefined}>
					{index < step ? (
						<button
							type="button"
							onClick={() => onStep(index)}
							className={cn(item, 'hover:text-foreground')}
						>
							<CheckCircleIcon size={18} aria-hidden="true" className="text-success" />
							{index + 1}. {label}
						</button>
					) : (
						<span
							className={cn(
								item,
								index === step && 'border-foreground font-medium text-foreground'
							)}
						>
							<StepIcon size={18} weight="duotone" aria-hidden="true" className="max-sm:hidden" />
							{index + 1}. {label}
						</span>
					)}
				</li>
			))}
			<EdgeMark />
		</ol>
	);
}

/** The target as it was filled in until now, drawn and in words. */
function SoFar({ draft, step }: { draft: Draft; step: number }) {
	const { targets: text } = useTexts();
	const { kind, host, proxy, url, name } = draft;
	const address = parseAddress(url);
	const notYet = <span className="text-muted">{text.create.notYet}</span>;
	return (
		<>
			<div className="mx-auto mb-4 max-w-72">
				<DraftYard
					isKnown={kind === 'local' || /\.|^\d/.test(host.trim())}
					hasProxy={step > 1 && proxy === 'checkship'}
				/>
			</div>
			<Facts
				facts={[
					[text.server, kind === 'local' ? text.thisMachine : host.trim() || notYet],
					[
						text.address,
						step < 1
							? notYet
							: proxy === 'own'
								? text.reached.ownProxy
								: address
									? `*.${address.host}`
									: notYet
					],
					[text.name, name.trim() || notYet]
				]}
			/>
		</>
	);
}
