'use client';

import { ArrowsClockwiseIcon, GearSixIcon, SquaresFourIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { TargetYard } from '@/components/brand/yards';
import { Alert, DetailHeader, Tabs } from '@/components/layout/detail';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { api, ApiError } from '@/lib/api';
import { useApps, type Target } from '@/lib/queries';
import { targetState, usesOf } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { DateTime } from '@/components/ui/date-time';
import { loadsOf } from './facts';
import { TargetState } from './state';

/** The same on both pages of a target. */
export function TargetHeader({ target }: { target: Target }) {
	const { targets: text, actions } = useTexts();
	const client = useQueryClient();
	const path = usePathname();
	const { data: apps = [] } = useApps();
	const [isAsking, setIsAsking] = useState(false);
	const [problem, setProblem] = useState('');
	const state = targetState(target);
	const page = `/targets/${target.id}/`;

	const setUpAgain = async () => {
		setIsAsking(true);
		setProblem('');
		try {
			await api('POST', `/targets/${target.id}/reconfigure`);
			await client.invalidateQueries({ queryKey: ['targets'] });
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			setProblem(error.code === 'offline' ? actions.offline : actions.failed);
		}
		setIsAsking(false);
	};

	return (
		<>
			<DetailHeader
				title={target.name}
				drawing={<TargetYard state={state} loads={loadsOf(usesOf(apps, target.id))} />}
				actions={
					state !== 'deleting' && (
						<Button
							variant={state === 'failed' ? 'primary' : 'secondary'}
							icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
							isLoading={isAsking || state === 'configuring'}
							loadingLabel={text.settingUp}
							onClick={setUpAgain}
						>
							{text.again}
						</Button>
					)
				}
			>
				<div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<TargetState target={target} />
					<span>
						{state !== 'ready'
							? text.lines[state]
							: target.state.last_ready_version && (
									<>
										{text.setUp} <DateTime value={target.state.last_ready_version} />
									</>
								)}
					</span>
				</div>
			</DetailHeader>
			{problem && (
				<Alert>
					<Notice>{problem}</Notice>
				</Alert>
			)}
			{state !== 'deleting' && (
				<Tabs
					label={target.name}
					tabs={[
						{ href: page, icon: SquaresFourIcon, label: text.overview, isCurrent: path === page },
						{
							href: `${page}settings/`,
							icon: GearSixIcon,
							label: text.settings,
							isCurrent: path !== page
						}
					]}
				/>
			)}
		</>
	);
}
