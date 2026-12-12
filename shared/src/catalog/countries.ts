import rawCountries from '../data/countries.json';

interface CountryRecord {
  name: string;
  code: string;
  code_3: string;
  phone: string;
  phone_regex: string;
}

export interface Country {
  name: string;
  code: string;
  code3: string;
  phone: string;
  phoneRegex: string;
}

export const countries: readonly Country[] = (rawCountries as CountryRecord[]).map((country) => ({
  name: country.name,
  code: country.code,
  code3: country.code_3,
  phone: country.phone,
  phoneRegex: country.phone_regex,
}));

export function findCountryByCode(code: string): Country | undefined {
  const normalized = code.trim().toUpperCase();
  return countries.find((country) => country.code === normalized || country.code3 === normalized);
}
