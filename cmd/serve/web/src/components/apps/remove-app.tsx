'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { useTexts } from '@/lib/texts';

type RemoveAppProps = {
	app: { id: string; name: string };
	/** The server took it: it is being deleted. */
	onDone: () => void;
	onCancel: () => void;
};

/** Deletes an application for good, after a copy of its volumes unless someone doesn't want one. */
export function RemoveApp({ app, onDone, onCancel }: RemoveAppProps) {
	const { apps: text, common } = useTexts();
	const words = text.remove;
	const client = useQueryClient();
	const [hasBackup, setHasBackup] = useState(true);
	return (
		<Question
			text={<Rich>{words.question(app.name)}</Rich>}
			name={app.name}
			confirm={words.confirm}
			confirming={common.deleting}
			refusals={{ running_or_pending_deployments: words.busy }}
			onConfirm={async () => {
				await api('DELETE', `/apps/${app.id}${hasBackup ? '' : '?backup_volumes=false'}`);
				await client.invalidateQueries({ queryKey: ['apps'] });
				onDone();
			}}
			onCancel={onCancel}
		>
			<TickBox
				label={words.backup}
				hint={hasBackup ? words.withBackup : words.withoutBackup}
				isTicked={hasBackup}
				onChange={setHasBackup}
			/>
		</Question>
	);
}
