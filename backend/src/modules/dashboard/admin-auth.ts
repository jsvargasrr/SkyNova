import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SESSION_MS = 8 * 60 * 60 * 1000;

export interface AdminSettings {
  configured: boolean;
  user: string;
  password: string;
  secret: string;
}

export function readAdminSettings(): AdminSettings {
  const user = readSetting('ADMIN_USER');
  const password = readSetting('ADMIN_PASSWORD');
  const secret = readSetting('ADMIN_SESSION_SECRET');
  return {
    configured: user.length > 0 && password.length > 0 && secret.length > 0,
    user,
    password,
    secret,
  };
}

export function sameSecret(left: string, right: string): boolean {
  const leftHash = createHash('sha256').update(left).digest();
  const rightHash = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function issueAdminToken(settings: AdminSettings): { token: string; expiresAt: string } {
  const expiresAt = new Date(Date.now() + SESSION_MS).toISOString();
  const payload = Buffer.from(JSON.stringify({ sub: settings.user, exp: expiresAt })).toString(
    'base64url',
  );
  const signature = createHmac('sha256', settings.secret).update(payload).digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

export function verifyAdminToken(token: string): boolean {
  const settings = readAdminSettings();
  if (!settings.configured) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const expected = createHmac('sha256', settings.secret).update(payload).digest('base64url');
  if (!sameSecret(signature, expected)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: string;
    };
    if (parsed.sub !== settings.user || !parsed.exp) return false;
    return new Date(parsed.exp).getTime() > Date.now();
  } catch {
    return false;
  }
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
