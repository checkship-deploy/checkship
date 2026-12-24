'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useCurrentApp, useOpenDeployment } from '@/components/apps/current-app';
import { environmentOf } from '@/components/apps/environment';
import { useNotSaved } from '@/components/apps/not-saved';
import { VariablesEditor } from '@/components/apps/variables-editor';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import type { Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { checkBlocks, fromBlocks, toBlocks } from '@/lib/variables';
import { SaveBar } from './save-bar';
import { SubHeader } from './sub-header';
import { useSaveEnvironment } from './use-save';

export function VariablesPage() {
	const environment = environmentOf(useSearchParams()) ?? 'production';
	return <Variables key={environment} environment={environment} />;
}

function Variables({ environment }: { environment: Environment }) {
	const { apps, common } = useTexts();
	const text = apps.variablesPage;
	const { app } = useCurrentApp();
	const router = useRouter();
	const note = useNote();
	const notSaved = useNotSaved();
	const save = useSaveEnvironment(environment);
	const openDeployment = useOpenDeployment();
	const [saved] = useState(() => toBlocks(app[environment].vars));
	const [blocks, setBlocks] = useState(saved);
	const last = app.latest_deployments[environment];
	const services = last?.state.services?.map(({ name }) => name).join(', ');
	const isChanged = JSON.stringify(blocks) !== JSON.stringify(saved);
	const settings = `/apps/${app.id}/edit/`;

	const { problems, isBusy, submit, forget } = useSubmit<'services'>({
		check: () => (Object.keys(checkBlocks(blocks)).length > 0 ? { services: 'wrong' } : {}),
		send: async () => {
			// Left out they are removed.
			const vars = blocks.length > 0 ? fromBlocks(blocks) : undefined;
			const deployment = isChanged ? await save({ vars }) : undefined;
			if (deployment) return openDeployment(deployment);
			note(apps.settings.saved, settings);
			router.push(settings);
		},
		explain: (error) => ({ form: notSaved(error) })
	});

	return (
		<>
			<SubHeader title={text.title(common.environments[environment].toLowerCase())}>
				{last ? text.redeploys : text.later}
			</SubHeader>
			<form noValidate onSubmit={submit}>
				<div className="relative border-b border-line px-(--gutter) py-(--header-space)">
					<div className="grid max-w-3xl gap-4">
						<VariablesEditor
							id="variables"
							blocks={blocks}
							problems={problems.services ? checkBlocks(blocks) : undefined}
							onChange={(blocks) => {
								setBlocks(blocks);
								if (Object.keys(checkBlocks(blocks)).length === 0) forget('services');
							}}
						/>
						{services && <p className="text-sm text-muted">{text.known(services)}</p>}
					</div>
					<EdgeMark />
				</div>
				<SaveBar
					save={last ? text.saveAndRedeploy : text.save}
					isBusy={isBusy}
					problem={problems.form}
					note={isChanged && text.notYet}
				/>
			</form>
		</>
	);
}
