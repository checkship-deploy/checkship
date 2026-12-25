'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { FieldFrame, aboutField } from './text-field';

type Language = 'yaml' | 'env';

type CodeFieldProps = {
	id: string;
	label: string;
	value: string;
	onChange: (value: string) => void;
	language: Language;
	/** The fewest lines it is high. */
	rows?: number;
	placeholder?: string;
	problem?: string;
	hint?: ReactNode;
};

/** Text to edit, with its colors painted behind it. */
export function CodeField({
	id,
	label,
	value,
	onChange,
	language,
	rows = 6,
	placeholder,
	problem,
	hint
}: CodeFieldProps) {
	const layer =
		'col-start-1 row-start-1 p-3 font-mono text-sm/5 whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:2]';
	return (
		<FieldFrame {...{ id, label, problem, hint }}>
			<div
				className={cn(
					'control-edge grid max-h-136 overflow-auto rounded-md border border-transparent bg-subtle focus-within:border-control',
					problem && 'border-danger'
				)}
				style={{ minHeight: `calc(${rows} * 1.25rem + 1.5rem)` }}
			>
				<pre aria-hidden="true" className={layer}>
					<Painted language={language}>{value}</Painted>{' '}
				</pre>
				<textarea
					{...aboutField(id, problem, hint)}
					value={value}
					placeholder={placeholder}
					spellCheck={false}
					autoCapitalize="off"
					autoComplete="off"
					autoCorrect="off"
					onChange={(event) => onChange(event.target.value)}
					className={cn(
						layer,
						'w-full resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none selection:bg-found placeholder:text-muted'
					)}
				/>
			</div>
		</FieldFrame>
	);
}

/** Text to read, painted the same. */
export function CodeView({ label, children }: { label: string; children: string }) {
	const id = useId();
	return (
		<pre
			id={id}
			role="region"
			aria-label={label}
			tabIndex={0}
			className="max-h-136 overflow-auto rounded-md bg-subtle p-3 font-mono text-sm/5 [tab-size:2]"
		>
			<Painted language="yaml">{children}</Painted>
		</pre>
	);
}

/** Names stay dark, values and comments are gray. Colors are kept for states. */
function Painted({ language, children }: { language: Language; children: string }) {
	return children.split('\n').map((line, index) => (
		<span key={index}>
			{index > 0 && '\n'}
			<Line language={language}>{line}</Line>
		</span>
	));
}

function Line({ language, children: line }: { language: Language; children: string }) {
	if (/^\s*#/.test(line)) return <i className="text-muted">{line}</i>;
	const [, name, value] =
		(language === 'env'
			? /^([^=]+=)(.*)$/.exec(line)
			: /^(\s*(?:- )?[\w.-]+:)(\s.*)?$/.exec(line)) ?? [];
	if (name === undefined) return line;
	return (
		<>
			{name}
			<span className="text-muted">{value}</span>
		</>
	);
}
