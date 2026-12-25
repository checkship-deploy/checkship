'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
	// One more try is enough to pass over a restart. More would only delay the message.
	const [client] = useState(
		() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 5_000 } } })
	);
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
