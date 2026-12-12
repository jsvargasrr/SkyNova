const OWNER_KEY = 'skynova.holdOwner';

export function holdOwner(): string {
  const existing = sessionStorage.getItem(OWNER_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  sessionStorage.setItem(OWNER_KEY, created);
  return created;
}
