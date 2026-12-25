'use client';

import { KeyIcon, SlidersHorizontalIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useRef, useState } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { ButtonLink } from '@/components/ui/button-link';
import { CopyButton } from '@/components/ui/copy-button';
import { Notice } from '@/components/ui/notice';
import { KeyRow, KeyValue, KeyValues, Site } from '@/components/ui/value';
import { useEnvironment } from '@/lib/app-queries';
import { bareUrl, liveUrls, socketAddresses } from '@/lib/app-state';
import { appUrl } from '@/lib/app-url';
import type { Environment } from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import {
	connectionUrl,
	credentialValue,
	hasWebPage,
	internalHost,
	valuesOf
} from '@/lib/templates/values';
import { useTexts } from '@/lib/texts';
import { useTemplateTexts } from '@/lib/texts/templates';
import { useCurrentApp } from './current-app';
import { EnvironmentSwitch } from './environment';

/**
 * What an application asks for when it is opened, and where others connect to it. The values are
 * those in its variables now, read the way its template writes them.
 */
export function Access() {
	const { apps, common } = useTexts();
	const { access: text } = apps;
	const read = useTemplateTexts();
	const { app } = useCurrentApp();
	const [environment, setEnvironment] = useState<Environment>('production');
	const { last, live } = useEnvironment(app, environment);
	const template = templateOfApp(app);

	useEffect(() => {
		if (new URLSearchParams(window.location.search).has('access')) {
			document.getElementById('access')?.scrollIntoView();
		}
	}, []);

	const { target, vars } = app[environment];
	const values = template ? valuesOf(template, vars) : {};
	const deployment = live ?? last;
	const hasPage = !template || hasWebPage(template);
	const visited = hasPage ? liveUrls(deployment)[0] : undefined;
	const url = visited ?? appUrl(target.url, app.name, environment);
	const sockets = socketAddresses(deployment, app.name, environment);
	const several = sockets.length > 1;
	const credentials = template?.credentials ?? [];
	const connect = template?.connect;
	const host = template && internalHost(template, app.name, environment);
	const connection = template && host && connectionUrl(template, values, host);

	return (
		<DetailSection
			id="access"
			icon={KeyIcon}
			title={text.title}
			end={<EnvironmentSwitch name="access" value={environment} onChange={setEnvironment} />}
		>
			<div className="grid gap-4">
				{!deployment && (
					<Notice kind="warning">
						{text.notYet(common.environments[environment].toLowerCase())}
					</Notice>
				)}
				<KeyValues key={environment}>
					{visited && <LinkRow name={text.open} url={visited} />}
					{template &&
						credentials.map((credential) => {
							const name = read(credential.label);
							const value = credentialValue(template, credential, values, url);
							return /^https?:\/\//.test(value) ? (
								<LinkRow key={name} name={name} url={value} />
							) : (
								<KeyValue key={name} name={name} value={value} isSecret={credential.secret} />
							);
						})}
					{connect && host && <KeyValue name={text.inside} value={`${host}:${connect.port}`} />}
					{connection && (
						<KeyValue
							name={text.connection}
							value={connection}
							// Anything but its host is a secret.
							isSecret={/\{(?!host\})\w+\}/.test(connect?.url ?? '')}
						/>
					)}
					{!connect &&
						sockets.map(({ service, inside }) => (
							<KeyValue
								key={inside}
								name={several ? `${text.inside}, ${service}` : text.inside}
								value={inside}
							/>
						))}
					{sockets.map(
						({ service, outside }) =>
							outside && (
								<KeyValue
									key={outside}
									name={several ? `${text.outside}, ${service}` : text.outside}
									value={bareUrl(outside)}
								/>
							)
					)}
				</KeyValues>
				<div className="grid max-w-[65ch] gap-2 text-muted">
					{template ? (
						<p>
							{credentials.length === 0 && !connect && (
								<strong className="font-medium text-foreground">{text.nothing} </strong>
							)}
							{read(template.after)}
						</p>
					) : (
						<p>{text.unknown}</p>
					)}
					{sockets.some(({ outside }) => outside) && <p>{text.firewall}</p>}
					{template?.firstStartOnly && <p>{text.firstStart(template.name)}</p>}
				</div>
				<div>
					<ButtonLink
						size="compact"
						href={`/apps/${app.id}/edit/variables/?environment=${environment}`}
						icon={<SlidersHorizontalIcon size={16} aria-hidden="true" />}
					>
						{text.edit}
					</ButtonLink>
				</div>
			</div>
		</DetailSection>
	);
}

function LinkRow({ name, url }: { name: string; url: string }) {
	const { copyThis } = useTexts().common;
	const source = useRef<HTMLSpanElement>(null);
	return (
		<KeyRow name={name}>
			<span className="flex min-h-11 min-w-0 items-center gap-1">
				<span ref={source} className="min-w-0">
					<Site url={url} />
				</span>
				<CopyButton label={copyThis(name)} value={url} source={source} />
			</span>
		</KeyRow>
	);
}
