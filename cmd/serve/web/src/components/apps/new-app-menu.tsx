import { CaretDownIcon, CodeIcon, PlusIcon, StackPlusIcon } from '@phosphor-icons/react/ssr';
import { Button } from '@/components/ui/button';
import { Menu } from '@/components/ui/menu';
import { useTexts } from '@/lib/texts';

/** The two ways to a new application. */
export function NewAppMenu() {
	const { add, addMenu } = useTexts().apps;
	return (
		<Menu
			isWide
			label={add}
			groups={[
				[
					{
						icon: StackPlusIcon,
						label: addMenu.template,
						note: addMenu.templateNote,
						href: '/apps/templates/'
					},
					{ icon: CodeIcon, label: addMenu.own, note: addMenu.ownNote, href: '/apps/new/' }
				]
			]}
		>
			<Button variant="primary" icon={<PlusIcon size={16} aria-hidden="true" />}>
				{add}
				<CaretDownIcon size={14} aria-hidden="true" />
			</Button>
		</Menu>
	);
}
