type SegmentedProps<Value extends string> = {
	/** One for each group on the page. */
	name: string;
	label: string;
	options: readonly { value: Value; label: string; lang?: string }[];
	value: string;
	onChange: (value: Value) => void;
};

/** One of a few options, all visible. Real radio buttons, so arrow keys work. */
export function Segmented<Value extends string>({
	name,
	label,
	options,
	value,
	onChange
}: SegmentedProps<Value>) {
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className="control-edge flex w-fit max-w-full flex-wrap rounded-md border border-transparent bg-subtle p-0.5 outline-offset-2 outline-control has-focus-visible:outline-2"
		>
			{options.map((option) => (
				<label
					key={option.value}
					lang={option.lang}
					className="relative grid h-8 place-items-center rounded-md px-3 text-muted transition-colors hover:text-foreground has-checked:bg-selected has-checked:font-medium has-checked:text-foreground max-[25rem]:px-2.5 pointer-coarse:h-11 pointer-coarse:min-w-11"
				>
					<input
						type="radio"
						name={name}
						value={option.value}
						checked={value === option.value}
						onChange={() => onChange(option.value)}
						className="absolute inset-0 appearance-none outline-none"
					/>
					<span className="col-start-1 row-start-1">{option.label}</span>
					{/* As wide as when it is chosen, so choosing doesn't move the others. */}
					<span aria-hidden="true" className="invisible col-start-1 row-start-1 h-0 font-medium">
						{option.label}
					</span>
				</label>
			))}
		</div>
	);
}
