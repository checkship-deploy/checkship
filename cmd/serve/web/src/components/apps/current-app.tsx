'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { AppDetail } from '@/lib/app-queries';
import type { Deployment } from '@/lib/queries';

/** To deploy something again. It is asked first, wherever the button was. */
export type Ask = { kind: 'redeploy' | 'promote'; deployment: Deployment };

type CurrentApp = {
	app: AppDetail;
	ask: Ask | undefined;
	setAsk: (ask: Ask | undefined) => void;
};

const Context = createContext<CurrentApp | null>(null);

/** The application of this address. The layout shows its pages only when there is one. */
export function useCurrentApp(): CurrentApp {
	const current = useContext(Context);
	if (!current) throw new Error('Outside the page of an application');
	return current;
}

export function CurrentApp({ app, children }: { app: AppDetail; children: ReactNode }) {
	const path = usePathname();
	const [asked, setAsked] = useState<{ ask: Ask; at: string }>();
	// Another page: the question is over.
	const ask = asked?.at === path ? asked.ask : undefined;
	return (
		<Context value={{ app, ask, setAsk: (ask) => setAsked(ask && { ask, at: path }) }}>
			{children}
		</Context>
	);
}

export const deploymentPath = ({ app_id, deployment_number }: Deployment) =>
	`/apps/${app_id}/deployments/${deployment_number}/`;

/** Shows the page of a deployment that was just asked for. */
export function useOpenDeployment() {
	const client = useQueryClient();
	const router = useRouter();
	return async (deployment: Deployment) => {
		await client.invalidateQueries({ queryKey: ['apps'] });
		void client.invalidateQueries({ queryKey: ['jobs'] });
		router.push(deploymentPath(deployment));
	};
}
