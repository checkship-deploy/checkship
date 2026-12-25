import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ssr';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useTexts } from '@/lib/texts';
import { EmptyState } from './empty-state';

type LoadFailedProps = {
	title: string;
	reason?: string;
	isRetrying: boolean;
	onRetry: () => void;
	isNested?: boolean;
};

/** A page that can't show anything, because checkship didn't answer. */
export function LoadFailed({ title, reason, isRetrying, onRetry, isNested }: LoadFailedProps) {
	const { actions } = useTexts();
	return (
		<EmptyState
			scene="failed"
			isNested={isNested}
			title={title}
			description={<span role="alert">{reason ?? actions.offline}</span>}
			action={
				<Button
					variant="primary"
					icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
					isLoading={isRetrying}
					loadingLabel={actions.tryingAgain}
					onClick={onRetry}
				>
					{actions.tryAgain}
				</Button>
			}
		/>
	);
}

/** An address with an ID that isn't in its list. */
export function Missing({ title, href, back }: { title: string; href: string; back: string }) {
	return (
		<EmptyState
			scene="notFound"
			title={title}
			description={useTexts().common.mayBeDeleted}
			action={
				<ButtonLink variant="primary" href={href}>
					{back}
				</ButtonLink>
			}
		/>
	);
}
