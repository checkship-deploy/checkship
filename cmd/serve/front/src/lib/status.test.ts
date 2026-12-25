import { describe, expect, it } from 'vitest';
import { DeploymentStatus } from '#lib/resources/deployments.ts';
import { DEPLOYMENT_CANCELLED, isCancelled } from './status.ts';

describe('cancelled deployments', () => {
	const cancelled = { status: DeploymentStatus.Failed, error_code: DEPLOYMENT_CANCELLED };
	const failed = { status: DeploymentStatus.Failed, error_code: 'compose_failed' };

	it('tells a cancellation from a failure', () => {
		expect(isCancelled(cancelled)).toBe(true);
		expect(isCancelled(failed)).toBe(false);
		expect(isCancelled({ status: DeploymentStatus.Succeeded })).toBe(false);
	});
});
