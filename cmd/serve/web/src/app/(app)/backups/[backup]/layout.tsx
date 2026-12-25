/** One page for every backup. The Go server puts the real ID in: see `idPage` in server.go. */
export const generateStaticParams = () => [{ backup: '__backup__' }];

export default function BackupLayout({ children }: LayoutProps<'/backups/[backup]'>) {
	return children;
}
