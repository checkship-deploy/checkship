'use client';

import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Preferences } from '@/components/preferences';
import { EmptyState } from '@/components/states/empty-state';
import { Button } from '@/components/ui/button';
import { useTexts } from '@/lib/texts';
import { fonts } from './fonts';
import './globals.css';

/** The last resort, when a page broke in the browser. It replaces the whole document. */
export default function GlobalError() {
	const { locale, crashed: text } = useTexts();
	const [isReloading, setIsReloading] = useState(false);
	return (
		<html lang={locale} suppressHydrationWarning className={fonts}>
			<body>
				<Preferences />
				<main>
					<title>{text.title}</title>
					<EmptyState
						className="min-h-svh"
						scene="failed"
						title={text.title}
						description={<span role="alert">{text.description}</span>}
						action={
							<Button
								variant="primary"
								icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
								isLoading={isReloading}
								loadingLabel={text.pending}
								onClick={() => {
									setIsReloading(true);
									window.location.reload();
								}}
							>
								{text.action}
							</Button>
						}
					/>
				</main>
			</body>
		</html>
	);
}
