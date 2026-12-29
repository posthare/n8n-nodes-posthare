import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_SECONDS = 300;

/** Checks "t=<unix>,v1=<hex>": HMAC-SHA256 of "<t>.<raw body>" with the signing secret. */
export function verifySignature(
	rawBody: string,
	header: string,
	secret: string,
	nowSeconds: number,
): boolean {
	const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header);
	if (!match || !secret || Math.abs(nowSeconds - Number(match[1])) > MAX_AGE_SECONDS) return false;
	const expected = createHmac('sha256', secret).update(`${match[1]}.${rawBody}`).digest();
	return timingSafeEqual(expected, Buffer.from(match[2], 'hex'));
}
