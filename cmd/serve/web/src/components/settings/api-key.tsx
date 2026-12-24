'use client';

import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code-block';
import { CopyButton } from '@/components/ui/copy-button';
import { IconButton } from '@/components/ui/icon-button';
import { Question } from '@/components/ui/question';
import { Saved } from '@/components/ui/saved';
import { api } from '@/lib/api';
import type { Profile } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { Block } from './block';

const exampleRequest = (origin: string) =>
	[
		'curl -X POST \\',
		'  -H "Authorization: Bearer $CHECKSHIP_API_KEY" \\',
		'  -H "Content-Type: application/json" \\',
		`  -d '{"environment":"production","git":{"branch":"main"}}' \\`,
		`  ${origin}/api/v1/apps/$APP_ID/deployments`
	].join('\n');

/** Its ends, enough to compare it with another one. */
const mask = (key: string) => `${key.slice(0, 4)}${'•'.repeat(24)}${key.slice(-4)}`;

export function ApiKey({ value }: { value: string }) {
	const { apiKey: text, actions } = useTexts();
	const client = useQueryClient();
	const shown = useRef<HTMLElement>(null);
	const regenerateButton = useRef<HTMLButtonElement>(null);
	const [isShown, setIsShown] = useState(false);
	const [status, setStatus] = useState<'idle' | 'asking' | 'renewed'>('idle');

	const regenerate = async () => {
		const { api_key } = await api<Pick<Profile, 'api_key'>>('PUT', '/profile/key');
		client.setQueryData<Profile>(['profile'], (profile) => profile && { ...profile, api_key });
		setStatus('renewed');
		document.getElementById('api-key-title')?.focus({ preventScroll: true });
	};

	return (
		<>
			<div className="control-edge flex h-11 items-center gap-1 rounded-md border border-transparent bg-subtle pr-1 pl-3 pointer-coarse:pr-0">
				<code
					ref={shown}
					aria-label={isShown ? undefined : text.hidden}
					role={isShown ? undefined : 'img'}
					className="min-w-0 flex-1 truncate font-mono text-sm"
				>
					{isShown ? value : mask(value)}
				</code>
				<IconButton
					label={text.show}
					tooltip={isShown ? actions.hide : actions.show}
					aria-pressed={isShown}
					icon={
						isShown ? (
							<EyeSlashIcon size={16} aria-hidden="true" />
						) : (
							<EyeIcon size={16} aria-hidden="true" />
						)
					}
					onClick={() => setIsShown(!isShown)}
				/>
				<CopyButton label={text.copy} value={value} source={shown} />
			</div>
			{status === 'renewed' && (
				<div className="mt-3">
					<Saved>{text.ready}</Saved>
				</div>
			)}
			<Block
				title={text.ci}
				description={
					<>
						{text.ciSteps[0]} <code className="font-mono text-sm">CHECKSHIP_API_KEY</code>{' '}
						{text.ciSteps[1]}
					</>
				}
			>
				<CodeBlock
					label={text.example}
					copyLabel={text.copyExample}
					code={exampleRequest(window.location.origin)}
				/>
			</Block>
			<Block>
				{status === 'asking' ? (
					<Question
						text={text.question}
						confirm={text.confirm}
						confirming={text.regenerating}
						onConfirm={regenerate}
						onCancel={() => {
							flushSync(() => setStatus('idle'));
							regenerateButton.current?.focus();
						}}
					/>
				) : (
					<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
						<p className="text-muted">{text.seen}</p>
						<Button ref={regenerateButton} size="compact" onClick={() => setStatus('asking')}>
							{text.regenerate}
						</Button>
					</div>
				)}
			</Block>
		</>
	);
}
