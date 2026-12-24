import { Box, line, type Place } from './isometric';

type ServerProps = {
	at: Place;
	/** The color of its lights. Without one it is not there yet: an outline. */
	light?: string;
};

export function Server({ at: [x, y], light }: ServerProps) {
	const front = y + 11;
	const shelves = [10, 20, 30].map((z) => line([x - 14, front, z], [x + 14, front, z])).join('');
	const lights = (from: number, to: number) =>
		[5, 15, 25, 36].map((z) => line([x + from, front, z], [x + to, front, z])).join('');
	return (
		<>
			<Box at={[x, y]} half={[14, 11]} height={42} material={light ? 'tower' : 'missing'} />
			<path stroke={light ? 'var(--tower-right)' : 'var(--brand)'} strokeWidth={1.5} d={shelves} />
			{light && (
				<path stroke="var(--background)" strokeOpacity={0.55} strokeWidth={4} d={lights(4, 11)} />
			)}
			<path
				stroke={light ?? 'var(--brand)'}
				strokeWidth={light ? 2.5 : 2}
				d={light ? lights(5, 10) : lights(6, 10)}
			/>
		</>
	);
}
