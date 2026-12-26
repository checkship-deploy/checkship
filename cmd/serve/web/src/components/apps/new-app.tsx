'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { AddressNotice } from '@/components/targets/address-notice';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Fold } from '@/components/ui/fold';
import { TextField } from '@/components/ui/text-field';
import { TickBox } from '@/components/ui/tick-box';
import { api, type ApiError } from '@/lib/api';
import {
	firstTarget,
	nameProblem,
	repositoryProblem,
	takenIn,
	usableTargets
} from '@/lib/app-form';
import type { AppDetail, NewApp as SentApp } from '@/lib/app-queries';
import { ENVIRONMENTS, type App, type Environment, type Target } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit, type Problems } from '@/lib/use-submit';
import { checkBlocks, fromBlocks, type VariableBlock } from '@/lib/variables';
import { EnvironmentSwitch } from './environment';
import { Addresses, NoTarget, RepositoryFields, TargetField } from './fields';
import { NotSaved, useNotSaved } from './not-saved';
import { VariablesEditor } from './variables-editor';

type Field = 'name' | 'repository' | Environment | 'variables';

export function NewApp({ apps, targets: all }: { apps: App[]; targets: Target[] }) {
	const { apps: text, common, actions } = useTexts();
	const words = text.create;
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const targets = usableTargets(all);

	const [name, setName] = useState('');
	const [chosen, setChosen] = useState<Partial<Record<Environment, string>>>({});
	const [hasGit, setHasGit] = useState(true);
	const [address, setAddress] = useState('');
	const [token, setToken] = useState('');
	const [isOpen, setIsOpen] = useState(false);
	const [shown, setShown] = useState<Environment>('production');
	const [variables, setVariables] = useState<Record<Environment, VariableBlock[]>>({
		production: [],
		staging: []
	});

	const first = firstTarget(targets);
	const places = {
		production: chosen.production ?? first,
		staging: chosen.staging ?? first
	};
	const targetOf = (environment: Environment) =>
		targets.find(({ id }) => id === places[environment]);
	const taken = (environment: Environment) =>
		words.problems.taken(targetOf(environment)?.name ?? '');

	const { problems, setProblems, isBusy, submit, forget } = useSubmit<Field>({
		check: () => {
			const found: Problems<Field> = {};
			const wrongName = nameProblem(name.trim());
			const takenAt = takenIn(apps, name.trim(), places);
			const wrongAddress = hasGit && repositoryProblem(address);
			if (wrongName) found.name = words.problems[wrongName];
			else if (takenAt) found.name = taken(takenAt);
			if (wrongAddress) found.repository = words.problems[wrongAddress];
			const wrong = ENVIRONMENTS.find((one) => Object.keys(checkBlocks(variables[one])).length > 0);
			if (wrong) {
				found.variables = wrong;
				setIsOpen(true);
				setShown(wrong);
			}
			return found;
		},
		send: async () => {
			const environment = (which: Environment) => ({
				target: places[which],
				vars: variables[which].length > 0 ? fromBlocks(variables[which]) : undefined
			});
			const body: SentApp = {
				name: name.trim(),
				version_control: hasGit
					? { url: address.trim(), token: token.trim() || undefined }
					: undefined,
				production: environment('production'),
				staging: environment('staging')
			};
			const { id } = await api<AppDetail>('POST', '/apps', body);
			await client.invalidateQueries({ queryKey: ['apps'] });
			note(words.created, `/apps/${id}/`);
			router.push(`/apps/${id}/`);
		},
		explain: (error) => explained(error)
	});

	const explained = (error: ApiError): Problems<Field> => {
		const { fields } = error;
		const found: Problems<Field> = {};
		const takenAt = ENVIRONMENTS.find(
			(one) => fields[`${one}.target`] === 'app_name_already_taken'
		);
		if (fields.name) found.name = words.problems[nameProblem(name.trim()) ?? 'badName'];
		else if (takenAt) found.name = taken(takenAt);
		if (fields['version_control.url']) found.repository = words.problems.badRepository;
		return Object.keys(found).length > 0 ? found : { form: notSaved(error) };
	};

	return (
		<>
			<DetailHeader title={text.add}>{words.description}</DetailHeader>
			{targets.length === 0 && <NoTarget />}
			<AddressNotice target={targetOf('production')} />
			<Halves
				asideLabel={words.addresses}
				aside={
					<Addresses
						name={name.trim()}
						targets={{ production: targetOf('production'), staging: targetOf('staging') }}
					/>
				}
			>
				<form noValidate onSubmit={submit} className="grid max-w-2xl gap-5">
					<TextField
						id="app-name"
						label={words.name}
						hint={words.nameHint}
						placeholder="storefront"
						autoComplete="off"
						autoCapitalize="none"
						spellCheck={false}
						value={name}
						problem={problems.name}
						onChange={(event) => {
							setName(event.target.value);
							forget('name');
						}}
					/>
					{targets.length > 0 && (
						<div className="grid gap-5 sm:grid-cols-2">
							{ENVIRONMENTS.map((environment) => (
								<TargetField
									key={environment}
									id={`app-${environment}`}
									label={words.runsOn(common.environments[environment])}
									targets={targets}
									value={places[environment]}
									onChange={(target) => {
										setChosen({ ...chosen, [environment]: target });
										forget('name');
									}}
								/>
							))}
						</div>
					)}
					<TickBox
						label={words.usesGit}
						hint={!hasGit && words.withoutGit}
						isTicked={hasGit}
						onChange={(isTicked) => {
							setHasGit(isTicked);
							forget('repository');
						}}
					/>
					{hasGit && (
						<RepositoryFields
							address={address}
							token={token}
							problem={problems.repository}
							onAddress={(address) => {
								setAddress(address);
								forget('repository');
							}}
							onToken={setToken}
						/>
					)}
					<Fold
						title={text.variables.title}
						note={common.optional}
						isOpen={isOpen}
						onToggle={setIsOpen}
					>
						<EnvironmentSwitch name="new-app-variables" value={shown} onChange={setShown} />
						<VariablesEditor
							key={shown}
							id={`new-${shown}`}
							blocks={variables[shown]}
							problems={problems.variables ? checkBlocks(variables[shown]) : undefined}
							onChange={(blocks) => setVariables({ ...variables, [shown]: blocks })}
						/>
					</Fold>
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							isLoading={isBusy}
							isDisabled={targets.length === 0}
							loadingLabel={common.creating}
							onClick={() => problems.form && setProblems({})}
						>
							{words.submit}
						</Button>
						<ButtonLink href="/apps/">{actions.cancel}</ButtonLink>
					</div>
				</form>
			</Halves>
		</>
	);
}
