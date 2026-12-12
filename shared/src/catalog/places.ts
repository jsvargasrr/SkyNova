export interface PlaceRecord {
  name: string;
  code: string;
  cityCode: string;
  type: 'airport' | 'city';
}

export interface AirlineRecord {
  code: string;
  name: string;
}

export const placeCatalogLocales = ['es', 'en', 'pt'] as const;

export type PlaceCatalogLocale = (typeof placeCatalogLocales)[number];
