'use client';

import type { Icon } from '@phosphor-icons/react';
import { useState } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { SectionLoader } from '@/components/states/loaders';
import { useTexts } from '@/lib/texts';
import { Button } from './button';
import { DaysChart, DaysTable, type Chart } from './days-chart';
import { Notice } from './notice';
import { Segmented } from './segmented';

type ChartSectionProps = {
	icon: Icon;
	title: string;
	/** Of the switch between two views. */
	switchLabel: string;
	/** Undefined while they load. */
	views?: { name: string; chart: Chart }[];
	loading: string;
	/** Why there is nothing to show. */
	problem?: string;
};

/** Days as bars or as a table, with one or more things to show about them. */
export function ChartSection({
	icon,
	title,
	switchLabel,
	views,
	loading,
	problem
}: ChartSectionProps) {
	const { charts } = useTexts();
	const [isTable, setIsTable] = useState(false);
	const [shown, setShown] = useState('0');
	const chart = views?.[Number(shown)]?.chart;

	return (
		<DetailSection
			icon={icon}
			title={title}
			end={
				views && (
					<div className="flex flex-wrap items-center gap-3">
						{views.length > 1 && (
							<Segmented
								name="chart"
								label={switchLabel}
								options={views.map(({ name }, index) => ({ value: String(index), label: name }))}
								value={shown}
								onChange={setShown}
							/>
						)}
						<Button size="compact" onClick={() => setIsTable(!isTable)}>
							{isTable ? charts.asChart : charts.asTable}
						</Button>
					</div>
				)
			}
		>
			{chart ? (
				isTable ? (
					<DaysTable {...chart} />
				) : (
					<DaysChart key={shown} {...chart} />
				)
			) : problem ? (
				<Notice>{problem}</Notice>
			) : (
				<SectionLoader label={loading} />
			)}
		</DetailSection>
	);
}
