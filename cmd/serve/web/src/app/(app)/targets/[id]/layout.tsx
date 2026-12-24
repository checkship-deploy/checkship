import { TargetPage } from '@/components/targets/target-page';

/** One page for every ID. The Go server puts the real one in: see `idPage` in server.go. */
export const generateStaticParams = () => [{ id: '__id__' }];

export default function TargetLayout({ children }: LayoutProps<'/targets/[id]'>) {
	return <TargetPage>{children}</TargetPage>;
}
