import Link from 'next/link';
import { Container, CONTAINER, CONTAINER_HEIGHT, Crane, FreePlace } from './crane';
import { Box, flat, line, MISSING, project, type Material, type Place } from './isometric';
import { Server } from './server';

// Drawings that show what is there, in the yard of the empty states. Always next to the same
// facts in words, so screen readers skip them.

export type YardServer = {
	id: string;
	name: string;
	state: 'ready' | 'failed' | 'configuring' | 'deleting';
	/** One container for each environment. */
	loads: Material[];
};

const LIGHTS = {
	ready: 'var(--success)',
	failed: 'var(--danger)',
	configuring: undefined,
	deleting: undefined
};

const FRONT: Place[] = [
	[0, 44],
	[44, 44],
	[88, 44]
];

/** One target: the crane, its server, and its containers in front, stacked when there are many. */
export function TargetYard({ state, loads }: Pick<YardServer, 'state' | 'loads'>) {
	const isBusy = state === 'configuring';
	return (
		<Crane
			x={14}
			hook={52}
			isOff={state === 'failed'}
			hasLoad={isBusy}
			motion={isBusy ? 'arrives' : 'still'}
			lane={<Server at={[84, 0]} light={LIGHTS[state]} />}
			front={FRONT.map((at, place) => {
				const stack = loads.slice(0, 9).filter((_, index) => index % 3 === place);
				if (stack.length === 0) return <FreePlace key={place} at={at} />;
				return stack.map((material, level) => (
					<Container
						key={`${place}-${level}`}
						at={at}
						z={level * CONTAINER_HEIGHT}
						material={material}
					/>
				));
			})}
		/>
	);
}

/** A target that is being filled in. */
export function DraftYard({ isKnown, hasProxy }: { isKnown: boolean; hasProxy: boolean }) {
	return (
		<Crane
			x={14}
			hook={50}
			hasLoad
			motion="still"
			lane={<Server at={[84, 0]} light={isKnown ? 'var(--control)' : undefined} />}
			front={FRONT.map((at) =>
				hasProxy ? (
					<path key={at[0]} {...MISSING} d={flat(at, CONTAINER)} />
				) : (
					<FreePlace key={at[0]} at={at} />
				)
			)}
		/>
	);
}

/** Where images are kept, one of them ready to go. */
export const RegistryYard = () => (
	<Crane
		x={6}
		hook={50}
		hasLoad
		motion="still"
		lane={([0, 13, 26] as const).map((z) => (
			<Box
				key={z}
				at={[61, 0]}
				half={[25, 15]}
				z={z}
				height={10}
				material={z === 13 ? 'lantern' : 'slab'}
			/>
		))}
		front={<FreePlace at={[0, 44]} />}
	/>
);

const GAP = 74;
const MOST_SERVERS = 6;

/** All targets side by side. A link for the mouse; the list beside it has the same ones. */
export function FleetYard({ servers }: { servers: YardServer[] }) {
	const shown = servers.slice(0, MOST_SERVERS);
	const end = (shown.length - 1) * GAP;
	const grid = [
		...[-24, 24, 72].map((y) => line([-34, y, 0], [end + 34, y, 0])),
		...shown.map((_, index) => line([index * GAP - 34, -24, 0], [index * GAP - 34, 72, 0])),
		line([end + 34, -24, 0], [end + 34, 72, 0])
	].join('');
	const [left] = project([-34, 96, 0]);
	const [right] = project([end + 34, -24, 0]);
	const [, bottom] = project([end, 118, 0]);
	return (
		<svg
			viewBox={`${left - 34} 52 ${right - left + 50} ${bottom - 44}`}
			aria-hidden="true"
			className="h-auto w-full max-w-[34rem]"
		>
			<path d={grid} stroke="var(--ground)" fill="none" />
			{shown.map(({ id, name, state, loads }, index) => {
				const x = index * GAP;
				const [textX, textY] = project([x - 4, 106, 0]);
				return (
					<Link
						key={id}
						href={`/targets/${id}/`}
						tabIndex={-1}
						className="fill-muted hover:fill-foreground hover:underline"
					>
						<path fill="transparent" d={flat([x, 24], [34, 48])} />
						<Server at={[x, 0]} light={LIGHTS[state]} />
						{loads.length === 0 && <FreePlace at={[x, 40]} />}
						{loads.slice(0, 6).map((material, place) => (
							<Container
								key={place}
								at={[x, place < 3 ? 44 : 70]}
								z={(place % 3) * CONTAINER_HEIGHT}
								material={material}
							/>
						))}
						<text
							x={textX}
							y={textY}
							textAnchor="middle"
							className="font-sans text-[9.5px] font-medium"
						>
							{name.length > 12 ? `${name.slice(0, 11)}…` : name}
						</text>
					</Link>
				);
			})}
		</svg>
	);
}

const QUEUE_MATERIALS = { running: 'lantern', failed: 'barrier', waiting: 'slab' } as const;
const MOST_JOBS = 7;

/** The queue: what runs is under the crane, the rest waits in line. */
export function QueueYard({ states }: { states: (keyof typeof QUEUE_MATERIALS)[] }) {
	const shown = states.slice(0, MOST_JOBS);
	return (
		<div className="w-full max-w-[34rem]">
			<Crane
				x={0}
				hook={CONTAINER_HEIGHT + (shown[0] === 'running' ? 17 : 23)}
				motion="still"
				area={[Math.max(336, 216 + shown.length * 41), Math.max(230, 146 + shown.length * 20)]}
				lane={shown.slice(0, 3).map((state, index) => (
					<g key={index}>
						{state === 'running' && <path {...MISSING} d={flat([index * 44, 0], [22, 15])} />}
						<Container at={[index * 44, 0]} material={QUEUE_MATERIALS[state]} />
					</g>
				))}
				front={shown.slice(3).map((state, index) => (
					<Container key={index} at={[164 + index * 44, 0]} material={QUEUE_MATERIALS[state]} />
				))}
			/>
		</div>
	);
}
