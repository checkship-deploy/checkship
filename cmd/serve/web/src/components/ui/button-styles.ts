import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'danger';
type Size = 'default' | 'compact';

const VARIANTS: Record<Variant, string> = {
	primary: 'border-foreground bg-foreground text-background hover:border-muted hover:bg-muted',
	secondary: 'control-edge border-transparent bg-subtle text-foreground hover:bg-selected',
	danger: 'control-edge border-transparent bg-subtle text-danger hover:bg-selected'
};

const SIZES: Record<Size, string> = {
	default: 'h-11 px-4',
	compact: 'h-9 px-3 pointer-coarse:h-11'
};

export type ButtonStyleProps = { variant?: Variant; size?: Size; className?: string };

export const buttonStyles = ({
	variant = 'secondary',
	size = 'default',
	className
}: ButtonStyleProps = {}) =>
	cn(
		'inline-flex items-center justify-center rounded-md border font-medium whitespace-nowrap transition-colors',
		SIZES[size],
		VARIANTS[variant],
		className
	);
