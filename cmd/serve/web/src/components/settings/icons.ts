import type { Icon } from '@phosphor-icons/react';
import {
	ArrowsHorizontalIcon,
	ArrowsInSimpleIcon,
	CalendarDotsIcon,
	CircleHalfIcon,
	CursorClickIcon,
	DevicesIcon,
	EnvelopeSimpleIcon,
	EyeglassesIcon,
	InfoIcon,
	KeyIcon,
	LockKeyIcon,
	MoonStarsIcon,
	PaletteIcon,
	PersonSimpleRunIcon,
	PlusIcon,
	RowsIcon,
	SidebarSimpleIcon,
	TextAaIcon,
	TextTIcon,
	TextUnderlineIcon,
	TranslateIcon
} from '@phosphor-icons/react/ssr';
import type { ChoiceName, PRESETS } from '@/lib/preferences';

/** Two-tone, like the sidebar. Always beside the name, so screen readers skip them. */
export const SECTION_ICONS = {
	appearance: PaletteIcon,
	language: TranslateIcon,
	email: EnvelopeSimpleIcon,
	password: LockKeyIcon,
	devices: DevicesIcon,
	'api-key': KeyIcon,
	about: InfoIcon
} satisfies Record<string, Icon>;

export type SectionId = keyof typeof SECTION_ICONS;

export const CHOICE_ICONS: Record<ChoiceName, Icon> = {
	theme: MoonStarsIcon,
	contrast: CircleHalfIcon,
	text: TextAaIcon,
	font: TextTIcon,
	links: TextUnderlineIcon,
	density: RowsIcon,
	width: ArrowsHorizontalIcon,
	sidebar: SidebarSimpleIcon,
	marks: PlusIcon,
	motion: PersonSimpleRunIcon,
	cursor: CursorClickIcon,
	dates: CalendarDotsIcon
};

export const PRESET_ICONS: Record<keyof typeof PRESETS, Icon> = {
	readable: EyeglassesIcon,
	dense: ArrowsInSimpleIcon
};
