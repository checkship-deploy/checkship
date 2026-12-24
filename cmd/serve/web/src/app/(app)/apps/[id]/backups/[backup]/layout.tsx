/** One page for every backup, as for the ID above it. */
export const generateStaticParams = () => [{ backup: '__backup__' }];

export default function BackupLayout({ children }: LayoutProps<'/apps/[id]/backups/[backup]'>) {
	return children;
}
