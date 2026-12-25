'use client';

import { CheckCircleIcon, SlidersHorizontalIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useState } from 'react';
import { NoMatch } from '@/components/apps/app-list';
import { TemplateLogo } from '@/components/apps/mark';
import { EdgeMark, PageHeader } from '@/components/layout/page-header';
import { ListRow } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { DataTable, TwoLines, type Column } from '@/components/ui/data-table';
import { RowIcon } from '@/components/ui/row-icon';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select-field';
import { categories, templates } from '@/lib/templates/catalog';
import type { Template, TemplateCategory } from '@/lib/templates/types';
import { needsSetup } from '@/lib/templates/values';
import { useTexts } from '@/lib/texts';
import { useTemplateTexts } from '@/lib/texts/templates';

export type TemplateFilter = { query: string; category: TemplateCategory | '' };
const NOTHING: TemplateFilter = { query: '', category: '' };

/** What to look for. It stays while templates open beside the list. */
export const useTemplateFilter = () => useState(NOTHING);

type FilterProps = { filter: TemplateFilter; onFilter: (filter: TemplateFilter) => void };

function useMatching({ query, category }: TemplateFilter) {
	const { categories } = useTexts().apps.templates;
	const read = useTemplateTexts();
	const wanted = query.trim().toLowerCase();
	return templates.filter(
		(one) =>
			(!category || one.category === category) &&
			[one.name, read(one.description), categories[one.category]]
				.join(' ')
				.toLowerCase()
				.includes(wanted)
	);
}

/** Both fit beside each other above the table, and below each other above the list. */
export function TemplateFilters({ filter, onFilter }: FilterProps) {
	const { apps } = useTexts();
	const text = apps.templates;
	return (
		<>
			<SearchField
				label={text.search}
				placeholder={apps.searchHint}
				value={filter.query}
				onChange={(query) => onFilter({ ...filter, query })}
				className="max-w-sm flex-[1_1_14rem]"
			/>
			<Select
				id="template-category"
				label={text.category}
				options={[
					['', text.allCategories],
					...categories.map((name) => [name, text.categories[name]] as const)
				]}
				value={filter.category}
				onChange={(category) => onFilter({ ...filter, category })}
				className="flex-[1_1_12rem] @min-[40rem]:max-w-60"
			/>
		</>
	);
}

/** Every template, with what it does. */
export function AllTemplates({ filter, onFilter }: FilterProps) {
	const text = useTexts().apps.templates;
	const read = useTemplateTexts();
	const shown = useMatching(filter);
	const columns: Column<Template>[] = [
		{
			label: text.columns.name,
			width: '19rem',
			cell: (template) => (
				<span className="flex items-center gap-3.5">
					<RowIcon>
						<TemplateLogo template={template} size={24} />
					</RowIcon>
					<TwoLines note={<code className="font-mono text-xs">{template.image}</code>}>
						<Link
							href={`/apps/templates/${template.id}/`}
							className="font-medium underline-offset-4 hover:underline"
						>
							{template.name}
						</Link>
					</TwoLines>
				</span>
			)
		},
		{ label: text.columns.purpose, cell: ({ description }) => read(description) },
		{
			label: text.category,
			width: '14rem',
			isWide: true,
			cell: ({ category }) => <span className="text-muted">{text.categories[category]}</span>
		},
		{
			label: text.columns.setup,
			width: '11rem',
			cell: (template) => (
				<span className="flex items-center gap-2">
					{needsSetup(template) ? (
						<>
							<SlidersHorizontalIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />
							{text.needsSetup}
						</>
					) : (
						<>
							<CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-success" />
							{text.ready}
						</>
					)}
				</span>
			)
		}
	];
	return (
		<>
			<PageHeader title={text.title} description={text.description(templates.length)} />
			<div className="relative flex flex-wrap items-center gap-3 border-b border-line px-(--gutter) py-5">
				<TemplateFilters filter={filter} onFilter={onFilter} />
				<EdgeMark />
			</div>
			{shown.length > 0 ? (
				<DataTable
					isLinked
					label={text.title}
					columns={columns}
					rows={shown}
					rowKey={({ id }) => id}
				/>
			) : (
				<NoMatch onClear={() => onFilter(NOTHING)}>{text.noMatch}</NoMatch>
			)}
			<p className="px-(--gutter) py-4 text-sm text-muted">{text.logos}</p>
		</>
	);
}

/** The same beside the template that is open. */
export function TemplateRows({ filter, onFilter }: FilterProps) {
	const { apps } = useTexts();
	const text = apps.templates;
	const shown = useMatching(filter);
	if (shown.length === 0) {
		return (
			<div role="status" className="grid justify-items-start gap-3 px-(--gutter) py-5">
				<p>{text.noMatch}</p>
				<Button size="compact" onClick={() => onFilter(NOTHING)}>
					{apps.clear}
				</Button>
			</div>
		);
	}
	return shown.map((template) => (
		<ListRow
			key={template.id}
			href={`/apps/templates/${template.id}/`}
			icon={<TemplateLogo template={template} size={24} />}
			title={template.name}
			note={[
				text.categories[template.category],
				needsSetup(template) && text.needsSetup.toLowerCase()
			]
				.filter(Boolean)
				.join(', ')}
		/>
	));
}
