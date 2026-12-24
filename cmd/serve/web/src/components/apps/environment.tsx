import { Segmented } from '@/components/ui/segmented';
import { ENVIRONMENTS, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

type EnvironmentSwitchProps = {
	/** One for each switch on the page. */
	name: string;
	value: Environment;
	onChange: (environment: Environment) => void;
};

export function EnvironmentSwitch({ name, value, onChange }: EnvironmentSwitchProps) {
	const { common } = useTexts();
	return (
		<Segmented
			name={name}
			label={common.environment}
			options={ENVIRONMENTS.map((value) => ({ value, label: common.environments[value] }))}
			value={value}
			onChange={onChange}
		/>
	);
}

/** An environment asked for in the address of a page. */
export const environmentOf = (query: URLSearchParams): Environment | undefined =>
	ENVIRONMENTS.find((name) => name === query.get('environment'));
