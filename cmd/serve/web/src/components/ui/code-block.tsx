'use client';

import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { CopyButton } from './copy-button';

type CodeBlockProps = {
	label: string;
	copyLabel: string;
	code: string;
	/** For one long line. Without it, long lines scroll. */
	isWrapped?: boolean;
};

export function CodeBlock({ label, copyLabel, code, isWrapped = false }: CodeBlockProps) {
	const source = useRef<HTMLPreElement>(null);
	return (
		<div className="flex items-start rounded-md bg-subtle">
			<pre
				ref={source}
				tabIndex={0}
				aria-label={label}
				className={cn(
					'min-w-0 flex-1 overflow-x-auto rounded-md py-3 pr-2 pl-3 font-mono text-sm/relaxed',
					isWrapped && 'break-words whitespace-pre-wrap'
				)}
			>
				{code}
			</pre>
			<div className="m-1 pointer-coarse:m-0">
				<CopyButton label={copyLabel} value={code} source={source} />
			</div>
		</div>
	);
}
