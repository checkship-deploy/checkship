'use client';

import { GlobeIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { Alert } from '@/components/layout/detail';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { SelectField } from '@/components/ui/select-field';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { suffixOf } from '@/lib/app-state';
import { ENVIRONMENTS, type Environment, type Target } from '@/lib/queries';
import { parseAddress } from '@/lib/targets';
import { useTexts } from '@/lib/texts';

/** An application needs a machine first. */
export function NoTarget() {
	const text = useTexts().apps.create;
	return (
		<Alert>
			<Notice kind="warning">
				<Rich>{text.noTarget}</Rich>
			</Notice>
			<ButtonLink
				href="/targets/new/"
				size="compact"
				icon={<PlusIcon size={16} aria-hidden="true" />}
			>
				{text.newTarget}
			</ButtonLink>
		</Alert>
	);
}

type TargetFieldProps = {
	id: string;
	label: string;
	targets: Target[];
	value: string;
	problem?: string;
	onChange: (target: string) => void;
};

export function TargetField({ targets, ...props }: TargetFieldProps) {
	const text = useTexts().apps.create;
	return (
		<SelectField
			{...props}
			options={targets.map(({ id, name, url }) => [
				id,
				`${name}, ${url ? parseAddress(url)?.host : text.ownProxy}`
			])}
		/>
	);
}

type RepositoryFieldsProps = {
	address: string;
	token: string;
	/** What happens to the token that is saved. Without one there is nothing to say. */
	saved?: 'kept' | 'removed';
	problem?: string;
	onAddress: (address: string) => void;
	onToken: (token: string) => void;
	onSaved?: (saved: 'kept' | 'removed') => void;
};

export function RepositoryFields({
	address,
	token,
	saved,
	problem,
	onAddress,
	onToken,
	onSaved
}: RepositoryFieldsProps) {
	const { apps, common } = useTexts();
	const text = apps.create;
	const link = 'underline underline-offset-4 hover:text-foreground';
	return (
		<>
			<TextField
				id="app-repository"
				type="url"
				label={text.repository}
				placeholder="https://github.com/you/project.git"
				autoComplete="off"
				spellCheck={false}
				value={address}
				problem={problem}
				onChange={(event) => onAddress(event.target.value)}
			/>
			<PasswordField
				id="app-token"
				label={`${text.token} ${common.optional}`}
				autoComplete="off"
				value={token}
				onChange={(event) => onToken(event.target.value)}
				hint={
					saved ? (
						<span>
							{saved === 'kept' ? text.tokenKept : text.tokenRemoved}{' '}
							<button
								type="button"
								onClick={() => onSaved?.(saved === 'kept' ? 'removed' : 'kept')}
								className={link}
							>
								{saved === 'kept' ? text.tokenRemove : text.tokenKeep}
							</button>
						</span>
					) : (
						<span>
							{text.tokenHint}{' '}
							{[
								[
									'GitHub',
									'https://docs.github.com/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token'
								],
								['GitLab', 'https://docs.gitlab.com/ee/user/profile/personal_access_tokens.html']
							].map(([name, href], index) => (
								<span key={name}>
									{index > 0 && ', '}
									<a href={href} target="_blank" rel="noopener" className={link}>
										{name}
										<span className="sr-only">{common.newTab}</span>
									</a>
								</span>
							))}
						</span>
					)
				}
			/>
		</>
	);
}

type AddressProps = {
	target?: Target;
	/** Empty while it has none yet. */
	name: string;
	environment?: Environment;
};

/** The address an application gets on a target, with its name standing out. */
export function Address({ target, name, environment = 'production' }: AddressProps) {
	const text = useTexts().apps.create;
	const address = parseAddress(target?.url ?? '');
	if (!address) return <span className="text-muted">{text.inOwnProxy}</span>;
	return (
		<span className="[overflow-wrap:anywhere]">
			<span className="text-muted">{`${address.protocol}//`}</span>
			<b className="font-semibold">{name || text.addressName}</b>
			{suffixOf(environment)}
			<wbr />.{address.host}
		</span>
	);
}

type AddressesProps = { name: string; targets: Record<Environment, Target | undefined> };

/** Beside the form: the addresses that follow from what was typed. */
export function Addresses({ name, targets }: AddressesProps) {
	const { apps, common } = useTexts();
	const text = apps.create;
	return (
		<div className="grid gap-4 text-sm">
			<h2 className="flex items-center gap-2.5 text-lg font-semibold">
				<GlobeIcon size={20} weight="duotone" aria-hidden="true" className="text-muted" />
				{text.addresses}
			</h2>
			{ENVIRONMENTS.map((environment) => (
				<div key={environment} className="grid gap-0.5">
					<h3 className="text-muted">{common.environments[environment]}</h3>
					<p className="text-base">
						<Address target={targets[environment]} name={name} environment={environment} />
					</p>
				</div>
			))}
			<p className="text-muted">
				{text.others}{' '}
				<code className="font-mono [overflow-wrap:anywhere]">api.{name || text.addressName}</code>.
			</p>
		</div>
	);
}
