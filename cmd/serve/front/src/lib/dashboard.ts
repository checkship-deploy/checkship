/** Formatting for figures (DESIGN.md §11.10). */

/** "48 s", "1 m 12 s", "14 min", "2 h 5 min", "3 d 4 h". */
export function formatSeconds(seconds: number | null | undefined): string {
	if (seconds == null || !Number.isFinite(seconds)) return '—';
	const s = Math.max(0, Math.round(seconds));
	if (s < 60) return `${s} s`;
	if (s < 600)
		return s % 60
			? `${Math.floor(s / 60)} m ${String(s % 60).padStart(2, '0')} s`
			: `${s / 60} min`;
	const minutes = Math.round(s / 60);
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.floor(minutes / 60);
	if (hours < 48) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
	const days = Math.floor(hours / 24);
	return hours % 24 ? `${days} d ${hours % 24} h` : `${days} d`;
}

export const formatRate = (rate: number | null | undefined) =>
	rate == null ? '—' : (rate * 100).toFixed(1).replace(/\.0$/, '');
