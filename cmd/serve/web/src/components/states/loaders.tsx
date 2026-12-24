import { CONTAINER_HEIGHT, Crane, FreePlace } from '@/components/brand/crane';
import { Logo } from '@/components/brand/logo';
import { GridFrame } from '@/components/layout/grid-frame';

/** For a whole page. Say what is loading. */
export function PageLoader({ label }: { label: string }) {
	return (
		<GridFrame
			className="flex-1"
			above={
				<div className="appear-late max-w-[21rem]">
					<Crane
						x={0}
						hook={CONTAINER_HEIGHT}
						hasLoad
						motion="works"
						lane={
							<>
								<FreePlace at={[0, 0]} />
								<FreePlace at={[81, 0]} />
							</>
						}
					/>
				</div>
			}
		>
			<p role="status" className="appear-late text-md">
				{label}
			</p>
		</GridFrame>
	);
}

/** For one part of a page. */
export function SectionLoader({ label }: { label: string }) {
	return (
		<p role="status" className="appear-late flex min-h-11 items-center gap-3 text-muted">
			<Logo size={24} isLoading />
			{label}
		</p>
	);
}
