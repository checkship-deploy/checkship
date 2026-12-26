import { Alert } from '@/components/layout/detail';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import type { Target } from '@/lib/queries';
import { betterAddress, openedAt, parseAddress } from '@/lib/targets';
import { useTexts } from '@/lib/texts';

/** Says when applications won't open from here, with the address that would. */
export function AddressNotice({ target }: { target?: Target }) {
	const text = useTexts().targets;
	const better = betterAddress(target, openedAt());
	if (!target?.url || !better) return null;
	return (
		<Alert>
			<div className="grid justify-items-start gap-3">
				<Notice kind="warning">
					<Rich>{text.elsewhere(parseAddress(target.url)?.host ?? '', openedAt())}</Rich>
				</Notice>
				<ButtonLink size="compact" href={`/targets/${target.id}/settings/?change=address`}>
					<span className="[overflow-wrap:anywhere]">{text.use(better)}</span>
				</ButtonLink>
			</div>
		</Alert>
	);
}
