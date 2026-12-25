'use client';

import { EmptyState } from '@/components/states/empty-state';
import { ButtonLink } from '@/components/ui/button-link';
import { useTexts } from '@/lib/texts';

export default function NotFound() {
	const text = useTexts().notFound;
	return (
		<main>
			<title>{`checkship - ${text.title}`}</title>
			<EmptyState
				className="min-h-svh"
				scene="notFound"
				title={text.title}
				description={text.description}
				action={
					<ButtonLink variant="primary" href="/">
						{text.action}
					</ButtonLink>
				}
			/>
		</main>
	);
}
