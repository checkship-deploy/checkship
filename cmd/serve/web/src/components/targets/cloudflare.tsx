'use client';

import { CheckCircleIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { Facts } from '@/components/ui/facts';
import { Question } from '@/components/ui/question';
import { api } from '@/lib/api';
import type { Cloudflare, Target } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

type CloudflareDetailsProps = { target: Target; cloudflare: Cloudflare; onClose: () => void };

/** What checkship did on Cloudflare for this target. Connecting starts at an application. */
export function CloudflareDetails({ target, cloudflare, onClose }: CloudflareDetailsProps) {
	const { targets, common } = useTexts();
	const text = targets.cloudflare;
	const client = useQueryClient();
	const note = useNote();
	const [isAsking, setIsAsking] = useState(false);
	const { tunnel, tunnel_allowed, zones, records } = cloudflare;
	const names = [...new Set(records.map(({ hostname }) => hostname))];

	const disconnect = async () => {
		await api('DELETE', `/targets/${target.id}/cloudflare`);
		note(text.done);
		onClose();
		await client.invalidateQueries({ queryKey: ['cloudflare', target.id] });
	};

	if (isAsking) {
		return (
			<Question
				text={[text.question, names.length > 0 && text.affected(names.join(', '))]
					.filter(Boolean)
					.join(' ')}
				confirm={text.confirm}
				confirming={text.disconnecting}
				onConfirm={disconnect}
				onCancel={() => setIsAsking(false)}
			/>
		);
	}

	const isHealthy = tunnel?.status === 'healthy';
	const Icon = isHealthy ? CheckCircleIcon : WarningIcon;
	return (
		<>
			<Facts
				facts={[
					[
						text.tunnel,
						tunnel ? (
							<span className="inline-flex items-center gap-2">
								<Icon
									size={16}
									aria-hidden="true"
									className={isHealthy ? 'text-success' : 'text-warning'}
								/>
								{isHealthy
									? text.healthy(tunnel.connections)
									: tunnel.status === 'degraded'
										? text.degraded
										: text.down}
							</span>
						) : (
							text.noTunnel
						)
					],
					[text.may, tunnel_allowed ? text.mayBoth : text.mayDns],
					[text.domains, zones.join(', ') || text.none],
					[
						text.records,
						names.length > 0
							? names.map((name) => (
									<code key={name} className="block font-mono text-[0.925em]">
										{name}
									</code>
								))
							: text.none
					]
				]}
			/>
			<div className="flex flex-wrap gap-3">
				<Button size="compact" variant="danger" onClick={() => setIsAsking(true)}>
					{text.disconnect}
				</Button>
				<Button size="compact" autoFocus onClick={onClose}>
					{common.close}
				</Button>
			</div>
		</>
	);
}
