import type { ReactNode } from 'react';
import { TickBox } from '@/components/ui/tick-box';

type VolumeTicksProps = {
	volumes: { key: string; note: ReactNode }[];
	/** The ones someone doesn't want. */
	without: string[];
	onChange: (without: string[]) => void;
};

/** Which volumes to take. All of them, unless someone says otherwise. */
export const VolumeTicks = ({ volumes, without, onChange }: VolumeTicksProps) => (
	<fieldset className="grid gap-2">
		<legend className="mb-1 font-medium">Volumes</legend>
		{volumes.map(({ key, note }) => (
			<TickBox
				key={key}
				label={
					<span className="grid py-0.5">
						<span className="font-medium">{key}</span>
						<span className="text-sm text-muted">{note}</span>
					</span>
				}
				isTicked={!without.includes(key)}
				onChange={(isTicked) =>
					onChange(isTicked ? without.filter((one) => one !== key) : [...without, key])
				}
			/>
		))}
	</fieldset>
);
