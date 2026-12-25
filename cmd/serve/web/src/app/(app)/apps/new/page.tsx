'use client';

import { NewApp } from '@/components/apps/new-app';
import { Ready } from '@/components/apps/ready';

export default function NewAppPage() {
	return <Ready>{(apps, targets) => <NewApp apps={apps} targets={targets} />}</Ready>;
}
