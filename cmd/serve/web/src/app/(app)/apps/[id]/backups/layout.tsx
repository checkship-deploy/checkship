import { BackupPanes } from '@/components/apps/backups/backup-list';

export default function BackupsLayout({ children }: LayoutProps<'/apps/[id]/backups'>) {
	return <BackupPanes>{children}</BackupPanes>;
}
