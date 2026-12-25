/** A place on the ground, in steps along the two axes of the drawing. */
export type Place = [x: number, y: number];
type Point = [x: number, y: number, z: number];
export type Material = 'tower' | 'slab' | 'lantern' | 'barrier' | 'failed';

const round = (value: number) => Math.round(value * 10) / 10;

/** Where a point is drawn. The axes go down to the right and down to the left; z goes up. */
export const project = ([x, y, z]: Point) => [
	round(124 + (x - y) * 0.9),
	round(126 + (x + y) * 0.45 - z)
];
const at = (point: Point) => project(point).join(' ');

export const line = (from: Point, to: Point) => `M${at(from)}L${at(to)}`;
const face = (...points: Point[]) => `M${points.map(at).join('L')}Z`;

/** A rectangle lying flat, `z` above the ground. */
export const flat = ([x, y]: Place, [halfX, halfY]: Place, z = 0) =>
	face(
		[x - halfX, y - halfY, z],
		[x + halfX, y - halfY, z],
		[x + halfX, y + halfY, z],
		[x - halfX, y + halfY, z]
	);

/** Something that is not there yet: an outline in the brand blue. */
export const MISSING = {
	fill: 'var(--pad)',
	stroke: 'var(--brand)',
	strokeWidth: 1.5,
	strokeLinejoin: 'round'
} as const;

type BoxProps = {
	at: Place;
	half: Place;
	z?: number;
	height: number;
	material: Material | 'missing';
};

/** A solid with three visible faces. Draw boxes from the back to the front. */
export function Box({ at: [x, y], half: [halfX, halfY], z = 0, height, material }: BoxProps) {
	const [left, right, back, front, top] = [x - halfX, x + halfX, y - halfY, y + halfY, z + height];
	const paint = (side: 'top' | 'left' | 'right') =>
		material === 'missing' ? MISSING : { fill: `var(--${material}-${side})` };
	return (
		<>
			<path
				{...paint('left')}
				d={face([left, front, z], [right, front, z], [right, front, top], [left, front, top])}
			/>
			<path
				{...paint('right')}
				d={face([right, front, z], [right, back, z], [right, back, top], [right, front, top])}
			/>
			<path {...paint('top')} d={flat([x, y], [halfX, halfY], top)} />
		</>
	);
}
