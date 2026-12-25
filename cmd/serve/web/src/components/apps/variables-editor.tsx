'use client';

import { PlusIcon, TrashIcon, UploadSimpleIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { useRef, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { CodeField } from '@/components/ui/code-field';
import { DropArea } from '@/components/ui/file-field';
import { IconButton } from '@/components/ui/icon-button';
import { TextField } from '@/components/ui/text-field';
import { useTexts } from '@/lib/texts';
import {
	parseVariables,
	serviceOfFile,
	strayLine,
	type BlockProblem,
	type VariableBlock
} from '@/lib/variables';

type VariablesEditorProps = {
	id: string;
	blocks: VariableBlock[];
	onChange: (blocks: VariableBlock[]) => void;
	/** By the place of the service. */
	problems?: Partial<Record<number, BlockProblem>>;
};

/** NAME=value lines for each service of a compose file. A .env file can be dropped on it. */
export function VariablesEditor({ id, blocks, onChange, problems = {} }: VariablesEditorProps) {
	const text = useTexts().apps.variables;
	const file = useRef<HTMLInputElement>(null);

	const change = (index: number, changes: Partial<VariableBlock>) =>
		onChange(blocks.map((block, at) => (at === index ? { ...block, ...changes } : block)));

	const focusName = (index: number) =>
		requestAnimationFrame(() => document.getElementById(`${id}-service-${index}`)?.focus());

	const add = (block: VariableBlock) => {
		onChange([...blocks, block]);
		focusName(blocks.length);
	};

	const read = async (file: File) => {
		const block = { service: serviceOfFile(file.name), text: (await file.text()).trimEnd() };
		const same = blocks.findIndex(({ service }) => service.trim() === block.service);
		// The same service twice would be refused, so its lines come after those already there.
		if (block.service && same >= 0) {
			change(same, { text: [blocks[same].text.trimEnd(), block.text].filter(Boolean).join('\n') });
		} else add(block);
	};

	return (
		<DropArea onFile={read} className="grid gap-5">
			{blocks.length === 0 && <p className="text-muted">{text.none}</p>}
			{blocks.map(({ service, text: lines }, index) => {
				const problem = problems[index];
				return (
					<div key={index} className="grid gap-3 border-line not-first:border-t not-first:pt-5">
						<div className="flex items-start gap-2">
							<div className="min-w-0 flex-1">
								<TextField
									id={`${id}-service-${index}`}
									label={text.service}
									placeholder={text.serviceHint}
									autoComplete="off"
									autoCapitalize="none"
									spellCheck={false}
									value={service}
									problem={problem && text.problems[problem]}
									onChange={(event) => change(index, { service: event.target.value })}
								/>
							</div>
							<IconButton
								label={text.remove(service || text.service)}
								icon={<TrashIcon size={16} aria-hidden="true" />}
								onClick={() => {
									onChange(blocks.filter((_, at) => at !== index));
									if (blocks.length > 1) focusName(Math.max(0, index - 1));
								}}
								className="mt-8"
							/>
						</div>
						<CodeField
							id={`${id}-lines-${index}`}
							label={text.title}
							language="env"
							rows={4}
							placeholder="NAME=value"
							value={lines}
							onChange={(text) => change(index, { text })}
							hint={<LinesNote lines={lines} />}
						/>
					</div>
				);
			})}
			<div className="flex flex-wrap items-center gap-3">
				<Button
					size="compact"
					icon={<PlusIcon size={16} aria-hidden="true" />}
					onClick={() => add({ service: '', text: '' })}
				>
					{text.add}
				</Button>
				<Button
					size="compact"
					icon={<UploadSimpleIcon size={16} aria-hidden="true" />}
					onClick={() => file.current?.click()}
				>
					{text.readFile}
				</Button>
				<input
					ref={file}
					type="file"
					hidden
					aria-label={text.readFile}
					onChange={(event: ChangeEvent<HTMLInputElement>) => {
						const [chosen] = event.target.files ?? [];
						if (chosen) read(chosen);
						event.target.value = '';
					}}
				/>
				<span className="text-sm text-muted pointer-coarse:hidden">{text.orDrop}</span>
			</div>
		</DropArea>
	);
}

/** A line that isn't a variable is said before saving, not lost in silence. */
function LinesNote({ lines }: { lines: string }) {
	const text = useTexts().apps.variables;
	const stray = strayLine(lines);
	const count = Object.keys(parseVariables(lines)).length;
	if (stray) {
		return (
			<span className="flex gap-2">
				<WarningIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
				{text.stray(stray)}
			</span>
		);
	}
	return count > 0 && text.count(count);
}
