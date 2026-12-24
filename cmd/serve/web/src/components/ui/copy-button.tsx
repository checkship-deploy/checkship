'use client';

import { CheckIcon, CopyIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { copyText } from '@/lib/clipboard';
import { useTexts } from '@/lib/texts';
import { IconButton } from './icon-button';

type CopyButtonProps = {
	label: string;
	value: string;
	/** Selected when the browser refuses to copy, so it can be copied by hand. */
	source?: RefObject<HTMLElement | null>;
	/** Instead of the usual one. */
	icon?: ReactNode;
};

export function CopyButton({ label, value, source, icon }: CopyButtonProps) {
	const { copied } = useTexts().actions;
	const [isCopied, setIsCopied] = useState(false);

	useEffect(() => {
		if (!isCopied) return;
		const timer = setTimeout(() => setIsCopied(false), 2000);
		return () => clearTimeout(timer);
	}, [isCopied]);

	const copy = async () => {
		if (await copyText(value)) setIsCopied(true);
		else if (source?.current) window.getSelection()?.selectAllChildren(source.current);
	};

	return (
		<>
			<span role="status" className="sr-only">
				{isCopied && copied}
			</span>
			<IconButton
				label={label}
				tooltip={isCopied ? copied : label}
				icon={
					isCopied ? (
						<CheckIcon size={16} aria-hidden="true" className="text-success" />
					) : (
						(icon ?? <CopyIcon size={16} aria-hidden="true" />)
					)
				}
				onClick={copy}
			/>
		</>
	);
}
