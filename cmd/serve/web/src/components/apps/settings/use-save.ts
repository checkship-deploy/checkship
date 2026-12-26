import { useQueryClient } from '@tanstack/react-query';
import { useCurrentApp } from '@/components/apps/current-app';
import { api } from '@/lib/api';
import type { AppChange, AppDetail, SentEnvironment } from '@/lib/app-queries';
import type { Environment } from '@/lib/queries';

/**
 * Changes one environment and leaves the rest as it is. The server deploys the last deployment
 * again with the change: that new one comes back, when there was something to deploy.
 */
export function useSaveEnvironment(environment: Environment) {
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const { target, vars } = app[environment];
	return async (
		changes: Partial<SentEnvironment>,
		others: Pick<AppChange, 'move_volumes'> = {}
	) => {
		const saved = await api<AppDetail>('PATCH', `/apps/${app.id}`, {
			[environment]: { target: target.id, vars, ...changes },
			...others
		} satisfies AppChange);
		const before = app.latest_deployments[environment]?.deployment_number;
		const last = saved.latest_deployments[environment];
		void client.invalidateQueries({ queryKey: ['domains', app.id] });
		await client.invalidateQueries({ queryKey: ['apps'] });
		return last && last.deployment_number !== before ? last : undefined;
	};
}
