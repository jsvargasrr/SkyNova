export interface FlightDeal {
  flightId: string;
  flightNumber: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureAt: string;
  date: string;
  airline: string;
  amountCop: number;
  stops: 0;
}

export interface FlightDeals {
  offers: FlightDeal[];
  promos: FlightDeal[];
}

export async function loadDeals(): Promise<FlightDeals> {
  const response = await fetch('/api/v1/flights/deals');
  if (!response.ok) throw new Error('deals');
  return response.json() as Promise<FlightDeals>;
}
