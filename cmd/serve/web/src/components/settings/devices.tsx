'use client';

import {
	ArrowsClockwiseIcon,
	CheckCircleIcon,
	DeviceMobileIcon,
	LaptopIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { SectionLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { DateTime } from '@/components/ui/date-time';
import { Notice } from '@/components/ui/notice';
import { Question } from '@/components/ui/question';
import { Saved } from '@/components/ui/saved';
import { api, ApiError } from '@/lib/api';
import { useDevices, type Device } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

const DAY = 86_400_000;
const ALL = 'others';

/** Says when a device is about to be signed out: once half of its 14 days are over. */
const daysLeft = ({ expires_at }: Device, now: number) => {
	const days = Math.ceil((Date.parse(expires_at) - now) / DAY);
	return days <= 7 ? Math.max(1, days) : null;
};

export function Devices() {
	const { devices: text, actions } = useTexts();
	const client = useQueryClient();
	const { data, isError, isFetching, refetch, dataUpdatedAt } = useDevices();
	/** The device to sign out, or all the others. */
	const [asked, setAsked] = useState<string | null>(null);
	const [said, setSaid] = useState('');

	if (!data) {
		if (!isError) return <SectionLoader label={text.loading} />;
		return (
			<div className="grid justify-items-start gap-4">
				<Notice>{text.failed}</Notice>
				<Button
					icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
					isLoading={isFetching}
					loadingLabel={actions.tryingAgain}
					onClick={() => refetch()}
				>
					{actions.tryAgain}
				</Button>
			</div>
		);
	}

	const others = data.filter((device) => !device.is_current);
	const nameOf = ({ browser, system }: Device) => text.name(browser, system);

	const ask = (what: string) => {
		setSaid('');
		setAsked(what);
	};
	const cancel = () => {
		flushSync(() => setAsked(null));
		document.getElementById(`sign-out-${asked}`)?.focus();
	};
	const end = async (path: string, done: string, isEnded: (device: Device) => boolean) => {
		try {
			await api('DELETE', path);
		} catch (error) {
			// It was signed out meanwhile, from somewhere else.
			if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
		}
		client.setQueryData<Device[]>(['devices'], (devices) =>
			devices?.filter((device) => !isEnded(device))
		);
		setAsked(null);
		setSaid(done);
		document.getElementById('devices-title')?.focus({ preventScroll: true });
	};

	return (
		<>
			<ul>
				{data
					.toSorted((a, b) => Number(b.is_current) - Number(a.is_current))
					.map((device) => (
						<li key={device.id} className="border-line py-3 not-last:border-b first:pt-0 last:pb-0">
							{asked === device.id ? (
								<Question
									text={text.question(nameOf(device))}
									confirm={text.confirm}
									confirming={text.signingOut}
									onCancel={cancel}
									onConfirm={() =>
										end(
											`/sessions/${device.id}`,
											text.done(nameOf(device)),
											({ id }) => id === device.id
										)
									}
								/>
							) : (
								<DeviceRow device={device} name={nameOf(device)} now={dataUpdatedAt}>
									{!device.is_current && (
										<Button
											id={`sign-out-${device.id}`}
											size="compact"
											aria-label={`${text.signOut}: ${nameOf(device)}`}
											onClick={() => ask(device.id)}
										>
											{text.signOut}
										</Button>
									)}
								</DeviceRow>
							)}
						</li>
					))}
			</ul>
			<div className="mt-4 space-y-4 empty:hidden">
				{others.length > 1 &&
					(asked === ALL ? (
						<Question
							text={text.othersQuestion(others.length)}
							confirm={text.othersConfirm}
							confirming={text.signingOut}
							onCancel={cancel}
							onConfirm={() => end('/sessions', text.othersDone, (device) => !device.is_current)}
						/>
					) : (
						<Button id={`sign-out-${ALL}`} size="compact" onClick={() => ask(ALL)}>
							{text.others}
						</Button>
					))}
				{said ? (
					<Saved>{said}</Saved>
				) : (
					others.length === 0 && <p className="text-muted">{text.alone}</p>
				)}
			</div>
		</>
	);
}

type DeviceRowProps = { device: Device; name: string; now: number; children: ReactNode };

function DeviceRow({ device, name, now, children }: DeviceRowProps) {
	const text = useTexts().devices;
	const DeviceIcon = device.is_mobile ? DeviceMobileIcon : LaptopIcon;
	const left = daysLeft(device, now);
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<div className="flex min-w-0 items-center gap-3">
				<DeviceIcon size={20} aria-hidden="true" className="shrink-0 text-muted" />
				<div>
					<p className="font-medium">{name}</p>
					{device.is_current ? (
						<p className="text-sm text-muted">
							<CheckCircleIcon
								size={16}
								aria-hidden="true"
								className="mr-2 inline align-[-0.2em] text-success"
							/>
							<span className="text-foreground">{text.current}</span>, {text.signedIn}{' '}
							<DateTime value={device.created_at} />
						</p>
					) : (
						<p className="text-sm text-muted">
							{text.active} <DateTime value={device.last_seen_at} />, {text.signedIn}{' '}
							<DateTime value={device.created_at} />
							{left && <span className="block">{text.expires(left)}</span>}
						</p>
					)}
				</div>
			</div>
			{children}
		</div>
	);
}
