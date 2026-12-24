'use client';

import { EmptyState } from '@/components/states/empty-state';
import { buttonStyles } from '@/components/ui/button-styles';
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
					// Not a <Link>: the overview is still in ../front, so it needs a full page load.
					<a href="/" className={buttonStyles({ variant: 'primary' })}>
						{text.action}
					</a>
				}
			/>
		</main>
	);
}
