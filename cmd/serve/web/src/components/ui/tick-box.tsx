import { CheckIcon } from '@phosphor-icons/react/ssr';
import { useId, type ReactNode } from 'react';

type TickBoxProps = {
	label: ReactNode;
	hint?: ReactNode;
	isTicked: boolean;
	onChange: (isTicked: boolean) => void;
};

export function TickBox({ label, hint, isTicked, onChange }: TickBoxProps) {
	const id = useId();
	return (
		<div className="grid justify-items-start">
			<label className="relative flex min-h-9 items-center gap-2.5 pointer-coarse:min-h-11">
				<input
					type="checkbox"
					checked={isTicked}
					aria-describedby={hint ? id : undefined}
					onChange={(event) => onChange(event.target.checked)}
					className="peer absolute inset-0 appearance-none outline-none"
				/>
				<span className="grid size-5 shrink-0 place-items-center rounded-md border border-control text-transparent outline-offset-2 outline-control peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2">
					<CheckIcon size={14} aria-hidden="true" />
				</span>
				{label}
			</label>
			{hint && (
				<p id={id} className="max-w-[65ch] pl-7.5 text-sm text-muted">
					{hint}
				</p>
			)}
		</div>
	);
}
