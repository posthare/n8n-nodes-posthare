import type { IDataObject } from 'n8n-workflow';

/** Turns "12, 31" or [12, "31"] into [12, 31]. Returns null when a value is not a positive whole number. */
export function toIds(value: unknown): number[] | null {
	const list = Array.isArray(value) ? value : String(value ?? '').split(',');
	const cleaned = list.map((item) => String(item).trim()).filter((item) => item !== '');
	const ids = cleaned.map(Number);
	return ids.every((id) => Number.isInteger(id) && id > 0) ? [...new Set(ids)] : null;
}

/**
 * Posthare takes either a timestamp with an offset or a local time with a time zone.
 * The n8n date field gives a local time without an offset, in the time zone of the workflow.
 */
export function toSchedule(value: string, timezone: string): IDataObject | null {
	const text = value.trim();
	if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(text)) {
		return { scheduled_at: text };
	}
	const local = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2}(\.\d+)?)?$/.exec(text);
	return local
		? { scheduled_local: `${local[1]} ${local[2]}`, scheduled_timezone: timezone }
		: null;
}
