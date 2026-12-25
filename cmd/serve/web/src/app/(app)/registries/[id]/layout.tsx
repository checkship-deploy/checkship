/** One page for every ID. The Go server puts the real one in: see `idPage` in server.go. */
export const generateStaticParams = () => [{ id: '__id__' }];

export default function RegistryLayout({ children }: LayoutProps<'/registries/[id]'>) {
	return children;
}
