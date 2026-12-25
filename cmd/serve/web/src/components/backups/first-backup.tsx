'use client';

import { PlusIcon, UploadSimpleIcon } from '@phosphor-icons/react/ssr';
import { Step } from '@/components/overview/first-run';
import { EmptyState } from '@/components/states/empty-state';
import { ButtonLink } from '@/components/ui/button-link';
import { LinkOut } from '@/components/ui/link-out';
import type { Place } from '@/lib/backups';
import { DOCS } from '@/lib/links';
import { useBackupStorage } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** None of the applications keeps anything. */
export function NothingToBackUp() {
	const { empty: text } = useTexts().backups;
	return (
		<EmptyState
			scene="disk"
			title={text.title}
			description={text.reason}
			action={
				<div className="flex flex-wrap gap-3">
					<ButtonLink variant="primary" href="/apps/">
						{text.apps}
					</ButtonLink>
					<ButtonLink
						href="/backups/upload/"
						icon={<UploadSimpleIcon size={16} aria-hidden="true" />}
					>
						{text.upload}
					</ButtonLink>
				</div>
			}
		/>
	);
}

/** There is data and no copy of it: three steps, and one next thing to do. */
export function FirstBackup({ places }: { places: Place[] }) {
	const { first: text, create, inEnvironment } = useTexts().backups;
	const { data: storage } = useBackupStorage();
	const hasStorage = storage !== undefined && storage.mode !== 'local';
	const at = hasStorage ? 2 : 1;
	const [{ app, environment }] = places;
	return (
		<EmptyState
			scene="disk"
			title={text.title}
			description={text.reason(places.length)}
			action={
				<>
					<ol className="mb-3">
						<Step
							number={1}
							at={at}
							isDone={hasStorage}
							title={hasStorage ? text.storageReady : text.storage}
							note={hasStorage ? text.storageReadyNote : text.storageNote}
						>
							<div className="flex flex-wrap gap-3">
								<ButtonLink variant="primary" href="/backups/storage/">
									{text.setUp}
								</ButtonLink>
								<ButtonLink href="/backups/new/">{text.without}</ButtonLink>
							</div>
						</Step>
						<Step
							number={2}
							at={at}
							title={text.make}
							note={text.makeNote(app.name, inEnvironment[environment])}
						>
							<ButtonLink
								variant="primary"
								href="/backups/new/"
								icon={<PlusIcon size={16} aria-hidden="true" />}
							>
								{create}
							</ButtonLink>
						</Step>
						<Step number={3} at={at} title={text.restore} note={text.restoreNote}>
							{null}
						</Step>
					</ol>
					<LinkOut href={`${DOCS}/reference/backups.html`}>{text.docs}</LinkOut>
				</>
			}
		/>
	);
}
