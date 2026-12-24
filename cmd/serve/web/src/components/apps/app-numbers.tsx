import { usePercent } from '@/components/targets/facts';
import { Alert, Numbers } from '@/components/layout/detail';
import { Notice } from '@/components/ui/notice';
import { formatDuration } from '@/lib/dates';
import type { Period, Summary } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** The last 30 days of an application, and the 30 days before to compare with. */
export function AppNumbers({ summary, isError }: { summary?: Summary; isError: boolean }) {
	const text = useTexts().apps.overview.numbers;
	const percent = usePercent();
	if (!summary) {
		return (
			isError && (
				<Alert>
					<Notice>{text.failed}</Notice>
				</Alert>
			)
		);
	}
	const { current, previous } = summary;
	const before = (key: keyof Period, format: (value: number) => string) => {
		const value = previous[key];
		return previous.deployments > 0 && value !== null ? text.before(format(value)) : text.period;
	};
	const duration = (value: number | null) => (value === null ? '–' : formatDuration(value));
	const recovery = current.median_recovery;

	return (
		<Numbers
			cells={[
				{
					value: current.deployments,
					label: text.deployments(current.deployments),
					note: before('deployments', String)
				},
				{
					value: percent(current.success_rate),
					label: text.worked,
					note: before('success_rate', percent)
				},
				{
					value: duration(current.median_duration),
					label: text.usual,
					note: before('median_duration', formatDuration)
				},
				{
					value: recovery === null ? text.none : formatDuration(recovery),
					label: recovery === null ? text.noRecovery : text.recovery,
					note: before('median_recovery', formatDuration)
				}
			]}
		/>
	);
}
