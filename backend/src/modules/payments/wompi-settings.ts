import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface WompiSettings {
  provider: 'mock' | 'wompi';
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  eventsSecret: string;
  apiUrl: string;
}

export function readPaymentSettings(): WompiSettings {
  const provider = readSetting('PAYMENT_PROVIDER') === 'wompi' ? 'wompi' : 'mock';
  return {
    provider,
    publicKey: readSetting('WOMPI_PUBLIC_KEY'),
    privateKey: readSetting('WOMPI_PRIVATE_KEY'),
    integritySecret: readSetting('WOMPI_INTEGRITY_SECRET'),
    eventsSecret: readSetting('WOMPI_EVENTS_SECRET'),
    apiUrl: readSetting('WOMPI_API_URL') || 'https://sandbox.wompi.co/v1',
  };
}

export function wompiReady(settings: WompiSettings = readPaymentSettings()): boolean {
  return (
    settings.provider === 'wompi' &&
    settings.publicKey.startsWith('pub_test_') &&
    settings.privateKey.startsWith('prv_test_') &&
    settings.integritySecret.startsWith('test_integrity_')
  );
}

function readSetting(key: string): string {
  const file = readEnvFile();
  const fromFile = file.get(key);
  if (fromFile !== undefined) return fromFile;
  return process.env[key]?.trim() ?? '';
}

function readEnvFile(): Map<string, string> {
  const values = new Map<string, string>();
  const path = resolve(__dirname, '../../../.env');
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}
