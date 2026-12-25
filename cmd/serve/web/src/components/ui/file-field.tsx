'use client';

import { FileIcon, UploadSimpleIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useRef, type DragEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/backups';
import { useTexts } from '@/lib/texts';
import { IconButton } from './icon-button';

type FileFieldProps = {
	id: string;
	/** What to choose, such as "an archive". */
	what: string;
	hint: string;
	accept: string;
	file: File | undefined;
	problem?: string;
	onChange: (file: File | undefined) => void;
};

type DropAreaProps = { onFile: (file: File) => void; className?: string; children: ReactNode };

/** Takes a file that is dropped anywhere on it. */
export const DropArea = ({ onFile, className, children }: DropAreaProps) => (
	<div
		onDragOver={(event: DragEvent) => event.preventDefault()}
		onDrop={(event: DragEvent) => {
			event.preventDefault();
			const file = event.dataTransfer.files[0];
			if (file) onFile(file);
		}}
		className={className}
	>
		{children}
	</div>
);

/** One file, chosen or dropped. */
export function FileField({ id, what, hint, accept, file, problem, onChange }: FileFieldProps) {
	const { files: text, locale } = useTexts();
	const input = useRef<HTMLInputElement>(null);

	return (
		<DropArea onFile={onChange} className="grid gap-2">
			{file ? (
				<div
					className={cn(
						'control-edge flex min-h-16 items-center gap-3 rounded-md border border-transparent bg-subtle py-2 pr-2 pl-4',
						problem && 'border-danger'
					)}
				>
					<FileIcon size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-muted" />
					<span className="grid min-w-0 flex-1">
						<span className="truncate">{file.name}</span>
						<span className={cn('text-sm', problem ? 'text-danger' : 'text-muted')}>
							{problem ? (
								<span id={`${id}-problem`} role="alert">
									{problem}
								</span>
							) : (
								formatBytes(file.size, locale)
							)}
						</span>
					</span>
					<IconButton
						label={text.remove}
						icon={<XIcon size={16} aria-hidden="true" />}
						onClick={() => {
							onChange(undefined);
							// The button is gone: the field takes the focus back.
							requestAnimationFrame(() => input.current?.focus());
						}}
					/>
				</div>
			) : (
				<label
					className={cn(
						'relative flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-dashed border-control px-4 py-3 transition-colors hover:bg-subtle',
						'outline-offset-2 outline-control has-focus-visible:outline-2',
						problem && 'border-danger'
					)}
				>
					<input
						ref={input}
						id={id}
						type="file"
						accept={accept}
						aria-invalid={Boolean(problem)}
						aria-describedby={problem ? `${id}-problem` : undefined}
						onChange={(event) => onChange(event.target.files?.[0])}
						className="absolute inset-0 opacity-0"
					/>
					<UploadSimpleIcon size={20} aria-hidden="true" className="shrink-0 text-muted" />
					<span>
						<span className="font-medium underline underline-offset-4">{text.choose(what)}</span>{' '}
						{text.orDrop}
					</span>
					<span className="basis-full pl-8 text-sm text-muted">{hint}</span>
				</label>
			)}
			{!file && problem && (
				<p id={`${id}-problem`} role="alert" className="text-sm text-danger">
					{problem}
				</p>
			)}
		</DropArea>
	);
}
