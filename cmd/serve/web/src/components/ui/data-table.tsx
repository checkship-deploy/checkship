import type { ReactNode } from 'react';
import { EdgeMark } from '@/components/layout/page-header';
import { cn } from '@/lib/cn';

export type Column<Row> = {
	label: string;
	/** Its name is only read out: a column of buttons. */
	isActions?: boolean;
	/** Left out where there is little room. */
	isWide?: boolean;
	/** Without one it takes what the others leave. */
	width?: string;
	cell: (row: Row) => ReactNode;
};

type DataTableProps<Row> = {
	label: string;
	columns: Column<Row>[];
	rows: Row[];
	rowKey: (row: Row) => string;
	/** What stands in the place of a row, such as a question about it. */
	instead?: (row: Row) => ReactNode;
	/** The link in the first cell opens the row from anywhere on it. */
	isLinked?: boolean;
	hasTopLine?: boolean;
};

/** Rows with the same columns. Where there is little room each row is a block of its cells. */
export function DataTable<Row>({
	label,
	columns,
	rows,
	rowKey,
	instead,
	isLinked = false,
	hasTopLine = false
}: DataTableProps<Row>) {
	const [first, ...others] = columns;
	return (
		<div className="relative">
			<table
				aria-label={label}
				className="w-full table-fixed border-separate border-spacing-0 @max-[48rem]:block"
			>
				<thead className="@max-[48rem]:sr-only">
					<tr className="text-left text-sm text-muted">
						{columns.map(({ label, isActions, isWide, width }) => (
							<th
								key={label}
								scope="col"
								style={{ width }}
								className={cn(
									'h-9 border-b border-line px-3 font-normal whitespace-nowrap first:pl-(--gutter) last:pr-(--gutter)',
									hasTopLine && 'border-t',
									isWide && '@max-[64rem]:hidden'
								)}
							>
								<span className={cn(isActions && 'sr-only')}>{label}</span>
							</th>
						))}
					</tr>
				</thead>
				<tbody className="@max-[48rem]:block">
					{rows.map((row) => {
						const other = instead?.(row);
						if (other) {
							return (
								<tr key={rowKey(row)} className="@max-[48rem]:block">
									<td
										colSpan={columns.length}
										className="border-b border-line bg-subtle px-(--gutter) py-4 @max-[48rem]:block [&_:is(input:not([type=checkbox]),label>span)]:bg-background [&_button]:bg-selected"
									>
										{other}
									</td>
								</tr>
							);
						}
						return (
							<tr
								key={rowKey(row)}
								className={cn(
									'relative transition-colors hover:bg-subtle',
									'@max-[48rem]:grid @max-[48rem]:grid-cols-[minmax(0,1fr)_auto] @max-[48rem]:items-center @max-[48rem]:gap-x-3 @max-[48rem]:gap-y-2 @max-[48rem]:border-b @max-[48rem]:border-line @max-[48rem]:px-(--gutter) @max-[48rem]:py-3',
									isLinked && '[&>th_a]:after:absolute [&>th_a]:after:inset-0'
								)}
							>
								<th
									scope="row"
									className="h-14 border-b border-line py-2 pr-3 pl-(--gutter) text-left font-normal @max-[48rem]:h-auto @max-[48rem]:border-0 @max-[48rem]:p-0"
								>
									{first.cell(row)}
								</th>
								{others.map(({ label, isActions, isWide, cell }) => (
									<td
										key={label}
										className={cn(
											'border-b border-line px-3 py-2 last:pr-(--gutter) @max-[48rem]:border-0 @max-[48rem]:p-0 @max-[48rem]:last:pr-0',
											isActions
												? 'text-right @max-[48rem]:col-start-2 @max-[48rem]:row-start-1'
												: '@max-[48rem]:col-span-2 empty:@max-[48rem]:hidden',
											isWide && '@max-[64rem]:hidden'
										)}
									>
										{cell(row)}
									</td>
								))}
							</tr>
						);
					})}
				</tbody>
			</table>
			<EdgeMark />
		</div>
	);
}

/** Two lines in one cell. */
export const TwoLines = ({ children, note }: { children: ReactNode; note: ReactNode }) => (
	<span className="grid min-w-0 gap-px">
		<span className="truncate">{children}</span>
		<span className="truncate text-sm text-muted">{note}</span>
	</span>
);
