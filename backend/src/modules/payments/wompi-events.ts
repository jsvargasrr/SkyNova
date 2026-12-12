import { createHash, timingSafeEqual } from 'node:crypto';
import { readPaymentSettings } from './wompi-settings';

export interface WompiEvent {
  event?: string;
  data?: Record<string, unknown>;
  signature?: { properties?: string[]; checksum?: string };
  timestamp?: number;
}

export function verifyWompiEvent(event: WompiEvent, headerChecksum: string | undefined): boolean {
  const secret = readPaymentSettings().eventsSecret;
  const properties = event.signature?.properties;
  const checksum = headerChecksum || event.signature?.checksum;
  if (!secret || !properties || !checksum || event.timestamp === undefined || !event.data) {
    return false;
  }
  const payload =
    properties.map((property) => readProperty(event.data ?? {}, property)).join('') +
    String(event.timestamp) +
    secret;
  const expected = createHash('sha256').update(payload).digest('hex');
  const left = Buffer.from(expected);
  const right = Buffer.from(checksum);
  return left.length === right.length && timingSafeEqual(left, right);
}

function readProperty(data: Record<string, unknown>, path: string): string {
  let current: unknown = data;
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object' || !(part in current)) return '';
    current = (current as Record<string, unknown>)[part];
  }
  if (typeof current === 'string' || typeof current === 'number') return String(current);
  return '';
}
