import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { buttonStyles, type ButtonStyleProps } from './button-styles';

type ButtonLinkProps = Omit<ComponentProps<'a'>, 'href'> &
	ButtonStyleProps & {
		href: string;
		icon?: ReactNode;
		/** Not a page of the dashboard: a file of the server, or another site. */
		isOutside?: boolean;
	};

export function ButtonLink({
	href,
	icon,
	isOutside,
	variant,
	size,
	className,
	children,
	...props
}: ButtonLinkProps) {
	const Tag = isOutside ? 'a' : Link;
	return (
		<Tag
			{...props}
			href={href}
			className={buttonStyles({ variant, size, className: ['gap-2.5', className].join(' ') })}
		>
			{icon}
			{children}
		</Tag>
	);
}
