import type { Metadata } from 'next';
import { Preferences } from '@/components/preferences';
import { applyPreferences, CHOICES } from '@/lib/preferences';
import { fonts } from './fonts';
import './globals.css';

export const metadata: Metadata = { robots: 'noindex' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html lang="en" suppressHydrationWarning className={fonts}>
			<head>
				<script
					dangerouslySetInnerHTML={{ __html: `(${applyPreferences})(${JSON.stringify(CHOICES)})` }}
				/>
			</head>
			<body>
				<Preferences />
				{children}
			</body>
		</html>
	);
}
