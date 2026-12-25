'use client';

import { useEffect, useRef, useState } from 'react';
import { EdgeMark } from '@/components/layout/page-header';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { SECTION_ICONS, type SectionId } from './icons';

/** The last section that started above this part of the window is the one being read. */
const READING_LINE = 0.35;

function sectionInView(ids: string[]) {
	const { scrollHeight } = document.documentElement;
	if (window.innerHeight + window.scrollY >= scrollHeight - 2) return ids.at(-1);
	const line = window.innerHeight * READING_LINE;
	return (
		ids.findLast(
			(id) => (document.getElementById(id)?.getBoundingClientRect().top ?? line) < line
		) ?? ids[0]
	);
}

/** Links to the sections of the page. As high as the header, so its + lands on the sidebar's. */
export function JumpBar({ sections }: { sections: { id: SectionId; title: string }[] }) {
	const text = useTexts().settings;
	const bar = useRef<HTMLElement>(null);
	// After a click it stays on what was chosen, even if the page is too short to scroll there.
	const isHeld = useRef(false);
	const [current, setCurrent] = useState<string>(sections[0].id);
	const ids = sections.map(({ id }) => id).join(' ');

	useEffect(() => {
		const follow = () => {
			if (!isHeld.current) setCurrent(sectionInView(ids.split(' ')) ?? '');
		};
		const release = () => {
			isHeld.current = false;
		};
		follow();
		const releasing = ['wheel', 'touchmove', 'keydown'] as const;
		window.addEventListener('scroll', follow, { passive: true });
		releasing.forEach((name) => window.addEventListener(name, release, { passive: true }));
		return () => {
			window.removeEventListener('scroll', follow);
			releasing.forEach((name) => window.removeEventListener(name, release));
		};
	}, [ids]);

	useEffect(() => {
		// Keeps the current one visible where the bar is wider than the window.
		const link = bar.current?.querySelector<HTMLElement>('[aria-current]');
		if (!bar.current || !link) return;
		bar.current.scrollLeft = link.offsetLeft - bar.current.clientWidth / 2 + link.offsetWidth / 2;
	}, [current]);

	return (
		<div className="sticky top-0 z-20 border-b border-line bg-background">
			<nav
				ref={bar}
				aria-label={text.onThisPage}
				className="relative -mb-px flex gap-6 overflow-x-auto px-(--gutter) [scrollbar-width:none]"
			>
				{sections.map(({ id, title }) => {
					const Icon = SECTION_ICONS[id];
					return (
						<a
							key={id}
							href={`#${id}`}
							aria-current={current === id ? 'true' : undefined}
							onClick={() => {
								isHeld.current = true;
								setCurrent(id);
								// Reading and Tab go on from there. The browser does the scrolling.
								document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
							}}
							className={cn(
								'flex h-14 shrink-0 items-center gap-2 border-b-2 whitespace-nowrap transition-colors',
								current === id
									? 'border-foreground font-medium text-foreground'
									: 'border-transparent text-muted hover:text-foreground'
							)}
						>
							<Icon size={18} weight="duotone" aria-hidden="true" />
							{title}
						</a>
					);
				})}
			</nav>
			<EdgeMark />
		</div>
	);
}
