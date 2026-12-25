import { Providers } from '@/components/providers';

/** Every page of someone who is signed in. */
export default function AppLayout({ children }: LayoutProps<'/'>) {
	return <Providers>{children}</Providers>;
}
