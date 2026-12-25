import { DeploymentStatus, type State } from '#lib/resources/deployments.ts';

/** The error code of a cancelled deployment (seelf#7), stored as failed with it. */
export const DEPLOYMENT_CANCELLED = 'deployment_cancelled';

/**
 * A cancelled deployment is stored as failed, but it isn't a failure: it is shown grey, as
 * "Cancelled", and never counted with the failures (DESIGN.md §11.4).
 */
export function isCancelled(state: Pick<State, 'status' | 'error_code'>): boolean {
	return state.status === DeploymentStatus.Failed && state.error_code === DEPLOYMENT_CANCELLED;
}
