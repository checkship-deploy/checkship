'use client';

import { useSearchParams } from 'next/navigation';
import { environmentOf } from '@/components/apps/environment';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select-field';
import { cn } from '@/lib/cn';
import { RANGES, type Range } from '@/lib/overview';
import type { Filters } from '@/lib/overview-queries';
import { ENVIRONMENTS } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { Strip } from './parts';

const DEFAULT_RANGE = 30;

/** The filters in an address. The usual ones are left out. */
export function toSearch({ range, environment }: Filters, more: Record<string, string> = {}) {
	const query = new URLSearchParams(more);
	if (range !== DEFAULT_RANGE) query.set('range', String(range));
	if (environment) query.set('environment', environment);
	return query.size > 0 ? `?${query}` : '';
}

const readFilters = (query: URLSearchParams): Filters => ({
	range: RANGES.find((range) => String(range) === query.get('range')) ?? DEFAULT_RANGE,
	environment: environmentOf(query) ?? ''
});

/** They are in the address, so Back, a reload and the page with the failures keep them. */
export function useFilters() {
	const query = useSearchParams();
	const setFilters = (change: Partial<Filters>) => {
		// Not what is drawn: a change just before this one can still be on its way there.
		const { pathname, search } = window.location;
		const now = readFilters(new URLSearchParams(search));
		window.history.replaceState(null, '', pathname + toSearch({ ...now, ...change }));
	};
	return { filters: readFilters(query), setFilters, day: query.get('day') };
}

type FilterBarProps = {
	filters: Filters;
	onChange: (change: Partial<Filters>) => void;
	/** It stays in sight as long as what it changes, and says what the numbers are compared with. */
	isForNumbers?: boolean;
	/** It is about all environments. */
	isRangeOnly?: boolean;
};

export function FilterBar({
	filters: { range, environment },
	onChange,
	isForNumbers = false,
	isRangeOnly = false
}: FilterBarProps) {
	const { overview: text, common, locale } = useTexts();
	const today = new Date();
	const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - range + 1);
	const names = ENVIRONMENTS.map((name) => [name, common.environments[name]] as const);
	return (
		<Strip
			className={cn(
				'flex flex-wrap items-center gap-x-4 gap-y-3 px-(--gutter) py-4',
				isForNumbers &&
					'@min-[48rem]:sticky @min-[48rem]:top-0 @min-[48rem]:z-5 @min-[48rem]:bg-background'
			)}
		>
			<Segmented
				name="range"
				label={text.period}
				options={RANGES.map((days) => ({ value: String(days), label: text.days(days) }))}
				value={String(range)}
				onChange={(value) => onChange({ range: Number(value) as Range })}
			/>
			{!isRangeOnly && (
				<Select
					id="overview-environment"
					label={common.environment}
					options={[['', text.allEnvironments], ...names]}
					value={environment}
					onChange={(environment) => onChange({ environment })}
					isCompact
					className="w-52 max-md:flex-[1_1_9rem]"
				/>
			)}
			<p className="text-sm text-muted max-md:basis-full md:ml-auto">
				{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).formatRange(
					first,
					today
				)}
				{isForNumbers && `, ${text.compared(range)}`}
			</p>
		</Strip>
	);
}
