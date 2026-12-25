'use client';

import type { Icon } from '@phosphor-icons/react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/ssr';
import { use, useState } from 'react';
import { flushSync } from 'react-dom';
import { Section } from '@/components/layout/section';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/cn';
import {
	CHOICES,
	PRESETS,
	savePreferences,
	type ChoiceName,
	type Preferences
} from '@/lib/preferences';
import { useTexts } from '@/lib/texts';
import type { Texts } from '@/lib/texts/en';
import { usePreferences } from '@/lib/use-preferences';
import { CHOICE_ICONS, PRESET_ICONS, SECTION_ICONS } from './icons';
import { Found, isFound, SearchContext } from './search';
import { ThemeCards } from './theme-cards';

const GROUPS = {
	color: ['theme', 'contrast'],
	text: ['text', 'font', 'links'],
	layout: ['density', 'width', 'sidebar', 'marks'],
	behavior: ['motion', 'cursor', 'dates']
} as const satisfies Record<string, readonly ChoiceName[]>;

const NAMES = Object.keys(CHOICES) as ChoiceName[];
const DEFAULTS = Object.fromEntries(NAMES.map((name) => [name, CHOICES[name][0]])) as Preferences;

/** From small to large. The others are in the order they are declared. */
const ORDER: Partial<Record<ChoiceName, readonly string[]>> = {
	text: ['small', 'default', 'large', 'larger']
};

export function isChoiceFound(text: Texts['appearance'], name: ChoiceName, query: string) {
	const { label, description, keywords, options } = text.choices[name];
	return isFound([label, description, keywords, ...Object.values(options)].join(' '), query);
}

export function Appearance({ isHidden }: { isHidden: boolean }) {
	const text = useTexts().appearance;
	const query = use(SearchContext);
	const chosen = usePreferences();
	const [undo, setUndo] = useState<{ said: string; before: Preferences } | null>(null);
	const changed = NAMES.filter((name) => chosen[name] !== DEFAULTS[name]);
	// Found by its title: then all of it is shown.
	const isWhole = !query || isFound(`${text.title} ${text.description}`, query);
	const isShown = (name: ChoiceName) => isWhole || isChoiceFound(text, name, query);

	const change = (changes: Partial<Preferences>) => {
		savePreferences(changes);
		setUndo(null);
	};
	const changeAll = (changes: Partial<Preferences>, said: string) => {
		savePreferences(changes);
		setUndo({ said, before: chosen });
	};

	return (
		<Section
			id="appearance"
			icon={SECTION_ICONS.appearance}
			title={<Found>{text.title}</Found>}
			description={<Found>{text.description}</Found>}
			isHidden={isHidden}
			aside={
				<div className="mt-6 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
					<p role="status" className="text-muted">
						{undo ? undo.said : changed.length > 0 ? text.changed(changed.length) : text.unchanged}
					</p>
					{/* One button that changes its job, so it keeps the focus. */}
					{(undo || changed.length > 0) && (
						<Button
							size="compact"
							onClick={() => (undo ? change(undo.before) : changeAll(DEFAULTS, text.wasReset))}
						>
							{undo ? text.undo : text.reset}
						</Button>
					)}
				</div>
			}
		>
			<div className="space-y-8">
				<div hidden={!isWhole}>
					<GroupTitle>{text.startFrom}</GroupTitle>
					{(['readable', 'dense'] as const).map((name) => {
						const { label, description } = text.presets[name];
						return (
							<Row key={name} icon={PRESET_ICONS[name]} label={label} description={description}>
								<Button
									size="compact"
									aria-label={`${text.use}: ${label}`}
									onClick={() => changeAll({ ...DEFAULTS, ...PRESETS[name] }, text.wasUsed(label))}
								>
									{text.use}
								</Button>
							</Row>
						);
					})}
				</div>
				{Object.entries(GROUPS).map(([group, names]) => (
					<div key={group} hidden={!names.some(isShown)}>
						<GroupTitle>{text.groups[group as keyof typeof GROUPS]}</GroupTitle>
						{names.map((name) => {
							const { label, description } = text.choices[name];
							const options = text.choices[name].options as Record<string, string>;
							const first = text.backTo(options[DEFAULTS[name]]);
							const back = (
								<IconButton
									label={`${label}: ${first}`}
									tooltip={first}
									icon={<ArrowCounterClockwiseIcon size={16} aria-hidden="true" />}
									onClick={() => {
										// This button goes away: the option it chose takes the focus.
										flushSync(() => change({ [name]: DEFAULTS[name] }));
										document
											.querySelector<HTMLElement>(`[name="${name}"][value="${DEFAULTS[name]}"]`)
											?.focus();
									}}
									className={cn(chosen[name] === DEFAULTS[name] && 'invisible')}
								/>
							);
							if (name === 'theme') {
								return (
									<div
										key={name}
										hidden={!isShown(name)}
										className="space-y-3 border-line pt-(--row-space) pb-4 not-last:border-b"
									>
										<div className="flex items-start justify-between gap-4">
											<RowText icon={CHOICE_ICONS[name]} label={label} description={description} />
											{back}
										</div>
										<ThemeCards />
									</div>
								);
							}
							return (
								<Row
									key={name}
									icon={CHOICE_ICONS[name]}
									label={label}
									description={description}
									isHidden={!isShown(name)}
								>
									{/* On phones it goes under the text, with the way back at the right. */}
									<div className="flex max-w-full items-center gap-2 max-sm:w-full max-sm:flex-row-reverse max-sm:justify-between">
										{back}
										<Segmented
											name={name}
											label={label}
											options={(ORDER[name] ?? CHOICES[name]).map((value) => ({
												value,
												label: options[value]
											}))}
											value={chosen[name]}
											onChange={(value) => change({ [name]: value })}
										/>
									</div>
								</Row>
							);
						})}
					</div>
				))}
			</div>
		</Section>
	);
}

const GroupTitle = ({ children }: { children: string }) => (
	<h3 className="border-b border-line pb-2 text-sm text-muted">{children}</h3>
);

type RowTextProps = { icon: Icon; label: string; description: string };

const RowText = ({ icon: Icon, label, description }: RowTextProps) => (
	<div className="flex min-w-0 flex-[1_1_13rem] gap-3">
		<Icon size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-muted" />
		<div className="min-w-0">
			<p className="font-medium">
				<Found>{label}</Found>
			</p>
			<p className="text-sm text-muted">
				<Found>{description}</Found>
			</p>
		</div>
	</div>
);

type RowProps = RowTextProps & {
	isHidden?: boolean;
	children: React.ReactNode;
};

const Row = ({ isHidden, children, ...text }: RowProps) => (
	<div
		className={cn(
			'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-line py-(--row-space) not-last:border-b',
			isHidden && 'hidden'
		)}
	>
		<RowText {...text} />
		{children}
	</div>
);
