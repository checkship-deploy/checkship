import { CheckIcon } from '@phosphor-icons/react/ssr';

type TickBoxProps = { label: string; isTicked: boolean; onChange: (isTicked: boolean) => void };

export const TickBox = ({ label, isTicked, onChange }: TickBoxProps) => (
	<label className="relative flex min-h-9 items-center gap-2.5 justify-self-start pointer-coarse:min-h-11">
		<input
			type="checkbox"
			checked={isTicked}
			onChange={(event) => onChange(event.target.checked)}
			className="peer absolute inset-0 appearance-none outline-none"
		/>
		<span className="grid size-5 shrink-0 place-items-center rounded-md border border-control text-transparent outline-offset-2 outline-control peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2">
			<CheckIcon size={14} aria-hidden="true" />
		</span>
		{label}
	</label>
);
