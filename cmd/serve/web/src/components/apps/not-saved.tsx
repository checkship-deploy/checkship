import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import type { ApiError } from '@/lib/api';
import { useTexts } from '@/lib/texts';

/** Why nothing was saved, for what isn't about one field. */
export function useNotSaved() {
	const { notSaved } = useTexts().apps;
	return ({ code }: ApiError) =>
		code === 'offline' || code === 'failed' ? notSaved[code] : notSaved.refused(code);
}

export const NotSaved = ({ children }: { children?: string }) =>
	children && (
		<Notice>
			<Rich>{children}</Rich>
		</Notice>
	);
