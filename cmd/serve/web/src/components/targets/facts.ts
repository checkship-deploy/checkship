import type { Material } from '@/components/brand/isometric';
import { deploymentOutcome } from '@/lib/queries';
import type { Use } from '@/lib/targets';
import { useTexts } from '@/lib/texts';

export const countEnvironments = (uses: Use[]) =>
	uses.reduce((sum, { environments }) => sum + environments.length, 0);

const MATERIALS: Record<ReturnType<typeof deploymentOutcome>, Material> = {
	succeeded: 'lantern',
	running: 'lantern',
	failed: 'failed',
	waiting: 'slab',
	cancelled: 'slab'
};

/** One container in the drawing for each environment. */
export const loadsOf = (uses: Use[]) =>
	uses.flatMap(({ app, environments }) =>
		environments.map((name) => MATERIALS[deploymentOutcome(app.latest_deployments[name]?.state)])
	);

export function usePercent() {
	const { locale } = useTexts();
	const format = new Intl.NumberFormat(locale, { style: 'percent' });
	return (share?: number | null) => (share == null ? '–' : format.format(share));
}
