import type { CSSProperties, ReactNode } from 'react';
import { Box, flat, line, type Material, type Place } from './isometric';

export const CONTAINER: Place = [19, 11];
export const CONTAINER_HEIGHT = 18;
const BEAM = 74;

const RIBS = [-13, -6.5, 0, 6.5, 13];

type ContainerProps = { at: Place; z?: number; material?: Material };

export function Container({ at: [x, y], z = 0, material = 'slab' }: ContainerProps) {
	const [halfX, halfY] = CONTAINER;
	const top = z + CONTAINER_HEIGHT;
	const ribs = RIBS.map((i) => line([x + i, y + halfY, z + 2.5], [x + i, y + halfY, top - 2.5]));
	return (
		<>
			<Box at={[x, y]} half={CONTAINER} z={z} height={CONTAINER_HEIGHT} material={material} />
			<path
				stroke="#000"
				strokeOpacity={0.2}
				d={ribs.join('') + line([x + halfX, y, z + 1.5], [x + halfX, y, top - 1.5])}
			/>
		</>
	);
}

/** A free place on the ground. */
export const FreePlace = ({ at }: { at: Place }) => (
	<path d={flat(at, CONTAINER)} fill="none" stroke="var(--control)" strokeDasharray="4 4" />
);

const GRID = [
	...[-66, -22, 22, 66].map((y) => line([-66, y, 0], [154, y, 0])),
	...[-66, -22, 22, 66, 110, 154].map((x) => line([x, -66, 0], [x, 66, 0]))
].join('');

const Leg = ({ at }: { at: Place }) => (
	<>
		<Box at={at} half={[5.5, 5.5]} height={3} material="tower" />
		<Box at={at} half={[3, 3]} z={3} height={BEAM - 3} material="tower" />
	</>
);

type CraneProps = {
	/** How far along the beam the hook hangs, and how high above the ground. */
	x: number;
	hook: number;
	hasLoad?: boolean;
	isOff?: boolean;
	/** Carries containers across, again and again, or doesn't move. Otherwise it arrives once. */
	motion?: 'arrives' | 'works' | 'still';
	/** The size of the drawing, when what stands in front needs more room. */
	area?: [width: number, height: number];
	/** Behind the crane, between its legs and in front of it. */
	back?: ReactNode;
	lane?: ReactNode;
	front?: ReactNode;
};

/** The harbor crane of every drawing. Painted from the back to the front. */
export function Crane({
	x,
	hook,
	hasLoad,
	isOff,
	motion = 'arrives',
	area = [336, 230],
	back,
	lane,
	front
}: CraneProps) {
	const ropes = [x - 6, x + 6].map((side) => line([side, 0, BEAM - 6], [side, 0, hook + 3]));
	const from = x > 40 ? 'translate(-30px, -15px)' : 'translate(30px, 15px)';
	return (
		<svg viewBox={`0 0 ${area.join(' ')}`} aria-hidden="true" className="h-auto w-full">
			<path d={GRID} stroke="var(--ground)" />
			{back}
			<Leg at={[-22, -22]} />
			<Leg at={[134, -22]} />
			{lane}
			<g
				className={{ works: 'crane-carry', arrives: 'crane-arrive', still: undefined }[motion]}
				style={{ '--from': from } as CSSProperties}
			>
				<Box
					at={[x, 0]}
					half={[9, 6]}
					z={BEAM - 6}
					height={8}
					material={isOff ? 'slab' : 'lantern'}
				/>
				<path
					className="crane-rope"
					stroke="var(--tower-left)"
					strokeWidth={1.2}
					d={ropes.join('')}
				/>
				<g className="crane-load">
					{hasLoad && (
						<g className="crane-cargo">
							<Container at={[x, 0]} z={hook - CONTAINER_HEIGHT} material="lantern" />
						</g>
					)}
					<Box at={[x, 0]} half={[11, 5]} z={hook} height={3} material="tower" />
				</g>
			</g>
			<Leg at={[-22, 22]} />
			<Leg at={[134, 22]} />
			<Box at={[-22, 0]} half={[4, 27]} z={BEAM} height={6} material="tower" />
			<Box at={[134, 0]} half={[4, 27]} z={BEAM} height={6} material="tower" />
			<Box at={[56, 0]} half={[90, 4.5]} z={BEAM + 6} height={6} material="tower" />
			{front}
		</svg>
	);
}
