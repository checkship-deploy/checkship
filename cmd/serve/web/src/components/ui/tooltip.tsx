'use client';

import * as Radix from '@radix-ui/react-tooltip';
import type { ReactElement } from 'react';

type TooltipProps = {
	/** Also the accessible name of the control: put it there with aria-label. */
	label: string;
	side?: Radix.TooltipContentProps['side'];
	isEnabled?: boolean;
	children: ReactElement;
};

/** Names a control that only shows an icon, on hover and on focus. */
export function Tooltip({ label, side = 'bottom', isEnabled = true, children }: TooltipProps) {
	return (
		<Radix.Provider delayDuration={300}>
			<Radix.Root open={isEnabled ? undefined : false}>
				<Radix.Trigger asChild>{children}</Radix.Trigger>
				<Radix.Portal>
					<Radix.Content
						side={side}
						sideOffset={8}
						className="z-50 rounded-md bg-foreground px-2.5 py-1.5 text-sm text-background"
					>
						{label}
					</Radix.Content>
				</Radix.Portal>
			</Radix.Root>
		</Radix.Provider>
	);
}
