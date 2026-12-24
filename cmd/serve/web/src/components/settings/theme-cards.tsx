'use client';

import { CheckIcon } from '@phosphor-icons/react/ssr';
import { Logo } from '@/components/brand/logo';
import { cn } from '@/lib/cn';
import { CHOICES, savePreferences } from '@/lib/preferences';
import { useTexts } from '@/lib/texts';
import { usePreferences } from '@/lib/use-preferences';

const ROWS = [
	{ y: 86, width: 74, color: 'var(--success)' },
	{ y: 109, width: 56, color: 'var(--success)' },
	{ y: 132, width: 88, color: 'var(--danger)' },
	{ y: 155, width: 48, color: 'var(--success)' }
];

/** A page of checkship, small, in the theme of its `color-scheme`. */
function Miniature({ className }: { className: string }) {
	const bar = { height: 4, rx: 1.5 };
	return (
		<svg viewBox="0 0 320 180" aria-hidden="true" className={cn('palette block w-full', className)}>
			<path fill="var(--background)" d="M0 0h320v180H0z" />
			<path fill="var(--sidebar)" d="M0 0h80v180H0z" />
			<g transform="translate(9 6)">
				<Logo size={14} />
			</g>
			<rect x="6" y="34" width="68" height="16" rx="3" fill="var(--selected)" opacity=".6" />
			<g fill="var(--foreground)">
				<rect x="27" y="11" width="34" {...bar} />
				<rect x="12" y="39" width="6" height="6" rx="1.5" />
				<rect x="24" y="40" width="36" {...bar} />
				<rect x="96" y="40" width="62" height="7" rx="2" />
				<rect x="258" y="38" width="46" height="15" rx="3" />
			</g>
			<g fill="var(--muted)">
				{[60, 80, 100].map((y, index) => (
					<g key={y}>
						<rect x="12" y={y - 1} width="6" height="6" rx="1.5" />
						<rect x="24" y={y} width={[24, 32, 28][index]} {...bar} />
					</g>
				))}
				<rect x="96" y="52" width="40" {...bar} />
			</g>
			<path
				stroke="var(--line)"
				d="M80.5 0V180M0 26.5H320M80 72.5H320M96 99.5H304M96 122.5H304M96 145.5H304"
			/>
			<path
				stroke="var(--control)"
				className="guide-mark"
				d="M80.5 22v9M76 26.5h9M80.5 68v9M76 72.5h9"
			/>
			{ROWS.map(({ y, width, color }) => (
				<g key={y}>
					<rect x="96" y={y} width={width} {...bar} fill="var(--foreground)" />
					<circle cx="218" cy={y + 2} r="3.5" fill={color} />
					<rect x="268" y={y} width="36" {...bar} fill="var(--muted)" />
				</g>
			))}
		</svg>
	);
}

export function ThemeCards() {
	const { label, options } = useTexts().appearance.choices.theme;
	const { theme } = usePreferences();
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className="grid max-w-xl grid-cols-3 gap-4 max-[25rem]:gap-2"
		>
			{(['system', 'dark', 'light'] satisfies (typeof CHOICES.theme)[number][]).map((value) => (
				<label
					key={value}
					className="group relative overflow-hidden rounded-md border border-line outline-offset-2 outline-control has-focus-visible:outline-2"
				>
					<input
						type="radio"
						name="theme"
						value={value}
						checked={theme === value}
						onChange={() => savePreferences({ theme: value })}
						className="absolute inset-0 z-10 appearance-none outline-none"
					/>
					<span className="relative block">
						<Miniature className={value === 'dark' ? 'scheme-dark' : 'scheme-light'} />
						{value === 'system' && (
							<span className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
								<Miniature className="scheme-dark" />
							</span>
						)}
					</span>
					<span className="flex min-h-9 items-center justify-between gap-1 border-t border-line px-3 group-hover:bg-subtle group-has-checked:bg-selected group-has-checked:font-medium max-[25rem]:px-2">
						{options[value]}
						<CheckIcon
							size={16}
							aria-hidden="true"
							className="invisible shrink-0 group-has-checked:visible"
						/>
					</span>
				</label>
			))}
		</div>
	);
}
