import { defaultSettings } from '@skynova/shared';

export interface Party {
  adults: number;
  children: number;
  infants: number;
}

export const emptyParty: Party = { adults: 1, children: 0, infants: 0 };

export function partyValid(party: Party): boolean {
  const total = party.adults + party.children + party.infants;
  return (
    party.adults >= defaultSettings.minAdults &&
    party.adults <= defaultSettings.maxAdults &&
    party.children >= 0 &&
    party.children <= defaultSettings.maxChildren &&
    party.infants >= 0 &&
    party.infants <= party.adults &&
    total <= defaultSettings.maxSeatedPassengers
  );
}

export function changeParty(party: Party, who: keyof Party, delta: 1 | -1): Party {
  const next = { ...party, [who]: party[who] + delta };
  if (who === 'adults' && next.infants > next.adults) next.infants = next.adults;
  return partyValid(next) ? next : party;
}

export function readParty(params: URLSearchParams): Party | null {
  const adults = readCount(
    params.get('adults'),
    defaultSettings.minAdults,
    defaultSettings.maxAdults,
    1,
  );
  const children = readCount(params.get('children'), 0, defaultSettings.maxChildren, 0);
  const infants = readCount(params.get('infants'), 0, defaultSettings.maxInfants, 0);
  if (adults === null || children === null || infants === null) return null;
  const party = { adults, children, infants };
  return partyValid(party) ? party : null;
}

function readCount(raw: string | null, min: number, max: number, fallback: number): number | null {
  if (raw === null || raw === '') return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const count = Number(raw);
  return count >= min && count <= max ? count : null;
}
