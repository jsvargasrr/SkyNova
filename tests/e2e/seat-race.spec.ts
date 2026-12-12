import { expect, test, type Page } from '@playwright/test';

const searchPath =
  '/buscar?origin=BOG&destination=MDE&date=2026-12-12&adults=1&children=0&infants=0';

test('dos navegadores ven el mismo asiento bloqueado y luego libre', async ({
  browser,
  request,
}) => {
  const search = await request.get(
    'http://localhost:3000/api/v1/flights?origin=BOG&destination=MDE&date=2026-12-12&adults=1&children=0&infants=0',
  );
  expect(search.ok()).toBeTruthy();
  const result = (await search.json()) as {
    offers: Array<{ id: string; flightNumber: string; selectable: boolean }>;
  };
  const offer = result.offers.find((item) => item.flightNumber === 'NV2101' && item.selectable);
  if (!offer) throw new Error('NV2101 is not selectable');

  const seats = await request.get(`http://localhost:3000/api/v1/flights/${offer.id}/seats`);
  expect(seats.ok()).toBeTruthy();
  const map = (await seats.json()) as {
    seats: Array<{ seatNumber: string; status: string; exit: boolean }>;
  };
  const seat = map.seats.find((item) => item.status === 'AVAILABLE' && !item.exit);
  if (!seat) throw new Error('No available seat');

  const firstContext = await browser.newContext({ locale: 'es-CO' });
  const secondContext = await browser.newContext({ locale: 'es-CO' });
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();

  try {
    await openSeatMap(first);
    await openSeatMap(second);
    await expect(first.getByText('En vivo')).toBeVisible();
    await expect(second.getByText('En vivo')).toBeVisible();

    const firstSeat = first.getByRole('button', { name: seat.seatNumber, exact: true });
    const secondSeat = second.getByRole('button', { name: seat.seatNumber, exact: true });
    await expect(firstSeat).toBeVisible();
    await expect(secondSeat).toBeVisible();
    await expect(firstSeat).toBeEnabled();
    await expect(secondSeat).toBeEnabled();

    await firstSeat.click();
    await expect(firstSeat).toHaveAttribute('aria-pressed', 'true');
    await expect(secondSeat).toBeDisabled();
    await expect(secondSeat).toHaveAttribute('aria-pressed', 'false');

    await first.getByRole('button', { name: 'Liberar asientos' }).click();
    await expect(firstSeat).toHaveAttribute('aria-pressed', 'false');
    await expect(secondSeat).toBeEnabled();
  } finally {
    await firstContext.close();
    await secondContext.close();
  }
});

async function openSeatMap(page: Page): Promise<void> {
  await page.goto(searchPath);
  await page
    .getByRole('listitem')
    .filter({ hasText: 'NV2101' })
    .getByRole('button', { name: 'Seleccionar' })
    .click();
  await expect(page.getByRole('region', { name: 'Elige tus asientos' })).toBeVisible();
}
