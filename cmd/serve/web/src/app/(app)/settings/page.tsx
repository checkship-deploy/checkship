'use client';

import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useRef, useState } from 'react';
import { EdgeMark, PageHeader } from '@/components/layout/page-header';
import { Section } from '@/components/layout/section';
import { About } from '@/components/settings/about';
import { ApiKey } from '@/components/settings/api-key';
import { Appearance, isChoiceFound } from '@/components/settings/appearance';
import { Devices } from '@/components/settings/devices';
import { Email } from '@/components/settings/email';
import { SECTION_ICONS, type SectionId } from '@/components/settings/icons';
import { JumpBar } from '@/components/settings/jump-bar';
import { Language } from '@/components/settings/language';
import { Password } from '@/components/settings/password';
import { Found, isFound, SearchContext, SearchField } from '@/components/settings/search';
import { AppShell } from '@/components/shell/app-shell';
import { EmptyState } from '@/components/states/empty-state';
import { PageLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { CHOICES, type ChoiceName } from '@/lib/preferences';
import { useDevices, useProfile, type Profile } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

export default function SettingsPage() {
	const { settings: text, actions } = useTexts();
	const { data: profile, isError, isFetching, refetch } = useProfile();
	return (
		<AppShell crumb={text.title}>
			<title>{`checkship - ${text.title}`}</title>
			{profile ? (
				<Settings profile={profile} />
			) : isError ? (
				<EmptyState
					scene="failed"
					title={text.failed}
					description={<span role="alert">{actions.offline}</span>}
					action={
						<Button
							variant="primary"
							icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
							isLoading={isFetching}
							loadingLabel={actions.tryingAgain}
							onClick={() => refetch()}
						>
							{actions.tryAgain}
						</Button>
					}
				/>
			) : (
				<PageLoader label={text.loading} />
			)}
		</AppShell>
	);
}

function Settings({ profile }: { profile: Profile }) {
	const texts = useTexts();
	const text = texts.settings;
	const [typed, setTyped] = useState('');
	const query = typed.trim();

	const { isPending } = useDevices();
	const landedAt = useRef<number>(null);

	// The sections weren't there yet when the browser looked for the one in the address. Once more
	// when the devices are there, since a long list moves what follows, unless someone scrolled.
	useEffect(() => {
		if (landedAt.current !== null && landedAt.current !== window.scrollY) return;
		document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
		landedAt.current = window.scrollY;
	}, [isPending]);

	const sections = (
		[
			{ id: 'language', text: texts.language, content: <Language /> },
			{ id: 'email', text: texts.email, content: <Email email={profile.email} /> },
			{ id: 'password', text: texts.password, content: <Password email={profile.email} /> },
			{ id: 'devices', text: texts.devices, content: <Devices /> },
			{ id: 'api-key', text: texts.apiKey, content: <ApiKey value={profile.api_key} /> },
			{ id: 'about', text: texts.about, content: <About registeredAt={profile.registered_at} /> }
		] as const
	).map((section) => {
		const { title, description, words } = section.text;
		const included = query ? words.filter((word) => isFound(word, query)) : [];
		return {
			...section,
			title,
			included,
			isShown: !query || isFound(`${title} ${description}`, query) || included.length > 0
		};
	});

	const { appearance } = texts;
	const isAppearanceShown =
		!query ||
		isFound(`${appearance.title} ${appearance.description}`, query) ||
		(Object.keys(CHOICES) as ChoiceName[]).some((name) => isChoiceFound(appearance, name, query));

	const shown: { id: SectionId; title: string }[] = [
		...(isAppearanceShown ? [{ id: 'appearance' as const, title: appearance.title }] : []),
		...sections.filter(({ isShown }) => isShown)
	];

	return (
		<SearchContext value={query}>
			<PageHeader
				title={text.title}
				description={
					<span aria-live="polite">
						{query && shown.length > 0
							? text.matching(shown.length, sections.length + 1)
							: text.description}
					</span>
				}
				action={<SearchField value={typed} onChange={setTyped} />}
			/>
			{shown.length > 0 ? (
				<JumpBar sections={shown} />
			) : (
				<div className="relative flex flex-wrap items-center gap-4 border-b border-line px-(--gutter) py-6">
					<p role="status">{text.noMatch(query)}</p>
					<Button
						size="compact"
						onClick={() => {
							setTyped('');
							document.querySelector<HTMLElement>('[aria-keyshortcuts]')?.focus();
						}}
					>
						{text.clearSearch}
					</Button>
					<EdgeMark />
				</div>
			)}
			{/* Hidden, not removed: a search must not lose what was typed in a form. */}
			<Appearance isHidden={!isAppearanceShown} />
			{sections.map(({ id, text: section, content, included, isShown }) => (
				<Section
					key={id}
					id={id}
					icon={SECTION_ICONS[id]}
					isHidden={!isShown}
					title={<Found>{section.title}</Found>}
					description={
						<>
							<p>
								<Found>{section.description}</Found>
							</p>
							{included.length > 0 && (
								<p className="mt-1 text-sm">
									{text.includes}
									{included.map((word, index) => (
										<span key={word}>
											{index > 0 && ', '}
											<Found>{word}</Found>
										</span>
									))}
								</p>
							)}
						</>
					}
				>
					{content}
				</Section>
			))}
		</SearchContext>
	);
}
