import type { ReactNode } from 'react';
import { CONTAINER, CONTAINER_HEIGHT, Container, Crane, FreePlace } from '@/components/brand/crane';
import { Box, flat, line, MISSING, project, type Place } from '@/components/brand/isometric';

// One idea runs through all of them: the crane is ready, and what is missing stands on the
// ground in outline.

const LEFT: Place = [0, 0];
const MIDDLE: Place = [44, 0];
const RIGHT: Place = [81, 0];

/** The part a scene is about. It comes after the crane has arrived. */
const Later = ({ children }: { children: ReactNode }) => <g className="object-rise">{children}</g>;

const Pad = ({ at, z = 0 }: { at: Place; z?: number }) => (
	<path {...MISSING} d={flat(at, CONTAINER, z)} />
);

const FreePlaces = ({ y }: { y: number }) =>
	[0, 44, 88].map((x) => <FreePlace key={x} at={[x, y]} />);

function Server({ at: [x, y] }: { at: Place }) {
	const front = y + 11;
	const shelves = [10, 20, 30].map((z) => line([x - 14, front, z], [x + 14, front, z]));
	const lights = [5, 15, 25, 36].map((z) => line([x + 6, front, z], [x + 10, front, z]));
	return (
		<>
			<Box at={[x, y]} half={[14, 11]} height={42} material="missing" />
			<path stroke="var(--brand)" strokeWidth={1.5} d={shelves.join('')} />
			<path stroke="var(--brand)" strokeWidth={2} d={lights.join('')} />
		</>
	);
}

function Disk({ at: [x, y], z }: { at: Place; z: number }) {
	const [cx, bottom] = project([x, y, z]);
	const [rx, ry, top] = [21.6, 10.8, bottom - 9];
	return (
		<>
			<path
				{...MISSING}
				d={`M${cx - rx} ${top}V${bottom}A${rx} ${ry} 0 0 0 ${cx + rx} ${bottom}V${top}`}
			/>
			<ellipse {...MISSING} cx={cx} cy={top} rx={rx} ry={ry} />
		</>
	);
}

function Plus({ at: [x, y], z }: { at: Place; z: number }) {
	const bars = line([x - 7, y, z], [x + 7, y, z]) + line([x, y - 7, z], [x, y + 7, z]);
	return <path stroke="var(--brand)" strokeWidth={2.5} d={bars} />;
}

export const scenes = {
	/** No applications: the first container comes down on its place. */
	first: (
		<Crane
			x={44}
			hook={48}
			hasLoad
			back={<FreePlaces y={-44} />}
			lane={
				<>
					<FreePlace at={LEFT} />
					<Pad at={MIDDLE} />
					<FreePlace at={RIGHT} />
				</>
			}
			front={<FreePlaces y={44} />}
		/>
	),
	/** No deployments: from the yard onto the server. */
	deploy: (
		<Crane
			x={81}
			hook={54}
			hasLoad
			back={
				<>
					<Container at={[0, -44]} />
					<Container at={[44, -44]} />
					<Container at={[0, -44]} z={CONTAINER_HEIGHT} />
				</>
			}
			lane={
				<>
					<Container at={LEFT} />
					<Box at={RIGHT} half={[21, 17]} height={7} material="slab" />
					<Pad at={RIGHT} z={7} />
				</>
			}
		/>
	),
	/** No targets: a container, and no server to put it on. */
	server: (
		<Crane
			x={14}
			hook={50}
			hasLoad
			lane={
				<Later>
					<Server at={[76, 0]} />
				</Later>
			}
			front={<FreePlace at={[76, 44]} />}
		/>
	),
	/** No registries: a store of images, still an outline. */
	store: (
		<Crane
			x={6}
			hook={50}
			hasLoad
			lane={
				<Later>
					{[0, 13, 26].map((z) => (
						<Box key={z} at={[61, 0]} half={[25, 15]} z={z} height={10} material="missing" />
					))}
				</Later>
			}
			back={<FreePlace at={[0, -44]} />}
			front={<FreePlace at={[0, 44]} />}
		/>
	),
	/** No backups: the container is there, its copy is not. */
	copy: (
		<Crane
			x={72}
			hook={52}
			lane={
				<>
					<Container at={[10, 0]} material="lantern" />
					<Later>
						<Box at={[72, 0]} half={CONTAINER} height={CONTAINER_HEIGHT} material="missing" />
						<Plus at={[72, 0]} z={CONTAINER_HEIGHT} />
					</Later>
				</>
			}
			front={<FreePlace at={[72, 44]} />}
		/>
	),
	/** No volumes: no disk. */
	disk: (
		<Crane
			x={8}
			hook={52}
			lane={
				<>
					<Container at={[8, 0]} />
					<Later>
						{[0, 12, 24].map((z) => (
							<Disk key={z} at={[72, 0]} z={z} />
						))}
					</Later>
				</>
			}
		/>
	),
	/** Logs that can't be read: a barrier stands before the containers. */
	blocked: (
		<Crane
			x={0}
			hook={52}
			back={<Container at={[88, -44]} />}
			lane={
				<>
					<Container at={[84, 0]} />
					<Later>
						<Box at={MIDDLE} half={[3, 17]} height={5} material="barrier" />
						<Box at={MIDDLE} half={[3, 20]} z={9} height={10} material="barrier" />
					</Later>
				</>
			}
		/>
	),
	/** Not found: an empty hook over an empty place. */
	notFound: (
		<Crane
			x={44}
			hook={36}
			lane={
				<Later>
					<Pad at={MIDDLE} />
				</Later>
			}
		/>
	),
	/** Failed: the crane is off, and one container is red. */
	failed: (
		<Crane
			x={4}
			hook={56}
			isOff
			back={
				<>
					<Container at={[0, -44]} />
					<Container at={[88, -44]} />
				</>
			}
			lane={
				<>
					<Container at={LEFT} />
					<Later>
						<Container at={[50, 0]} material="failed" />
					</Later>
				</>
			}
			front={<Container at={[0, 44]} />}
		/>
	)
};

export type SceneName = keyof typeof scenes;
