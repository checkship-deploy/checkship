import { Alert } from '@/components/layout/detail';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { api } from '@/lib/api';
import { isUnfinished, useEnvironment } from '@/lib/app-queries';
import type { Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useCurrentApp, useOpenDeployment, type Ask } from './current-app';
import { SourceName } from './source';

/** Before something is deployed again: from what, and what it replaces. */
export function DeployQuestion({ ask: { kind, deployment } }: { ask: Ask }) {
	const { apps, common } = useTexts();
	const text = apps.deploy;
	const { app, setAsk } = useCurrentApp();
	const open = useOpenDeployment();
	const isPromotion = kind === 'promote';
	const environment = isPromotion ? 'production' : deployment.environment;
	const { last, live } = useEnvironment(app, environment);
	const number = deployment.deployment_number;

	return (
		<Question
			isSafe
			text={
				<>
					<Rich>
						{isPromotion
							? text.toProduction(number)
							: text.again(number, common.environments[environment].toLowerCase())}
					</Rich>{' '}
					{!isPromotion && (
						<>
							<SourceName source={deployment.source} />.{' '}
						</>
					)}
					{isPromotion && live && `${text.insteadOf(live.deployment_number)} `}
					{last && isUnfinished(last) && text.waits(last.deployment_number)}
				</>
			}
			confirm={isPromotion ? text.promote : text.redeploy}
			confirming={isPromotion ? text.promoting : text.sending}
			keep={text.notNow}
			refusals={{
				invalid_source_deployment: text.refusals.source,
				app_cleanup_requested: apps.page.gone.title
			}}
			onConfirm={async () => {
				const path = `/apps/${app.id}/deployments/${number}/${kind}`;
				await open(await api<Deployment>('POST', path));
			}}
			onCancel={() => setAsk(undefined)}
		/>
	);
}

/** The same across the whole page. */
export const DeployAlert = ({ ask }: { ask: Ask }) => (
	<Alert>
		<DeployQuestion ask={ask} />
	</Alert>
);
