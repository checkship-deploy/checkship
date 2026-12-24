import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { buttonStyles, type ButtonStyleProps } from './button-styles';

type ButtonLinkProps = Omit<ComponentProps<'a'>, 'href'> &
	ButtonStyleProps & {
		href: string;
		icon?: ReactNode;
		/** The page is still in ../front: a full page load. */
		isOld?: boolean;
	};

export function ButtonLink({
	href,
	icon,
	isOld,
	variant,
	size,
	className,
	children,
	...props
}: ButtonLinkProps) {
	const Tag = isOld ? 'a' : Link;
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
