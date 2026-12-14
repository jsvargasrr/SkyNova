import { expect, test } from '@playwright/test';

test('busca, bloquea, paga y muestra el código de reserva', async ({ page, request }) => {
  const search = await request.get(
    'http://localhost:3000/api/v1/flights?origin=BOG&destination=MDE&date=2026-12-20&adults=1&children=0&infants=0',
  );
  expect(search.ok()).toBeTruthy();
  const result = (await search.json()) as {
    offers: Array<{ id: string; flightNumber: string; selectable: boolean }>;
  };
  const offer = result.offers.find((item) => item.selectable);
  if (!offer) throw new Error('No selectable flight');

  const seats = await request.get(`http://localhost:3000/api/v1/flights/${offer.id}/seats`);
  expect(seats.ok()).toBeTruthy();
  const map = (await seats.json()) as {
    seats: Array<{ seatNumber: string; status: string }>;
  };
  const seat = map.seats.find((item) => item.status === 'AVAILABLE');
  if (!seat) throw new Error('No available seat');

  await page.goto(
    '/buscar?origin=BOG&destination=MDE&date=2026-12-20&adults=1&children=0&infants=0',
  );
  await page
    .getByRole('listitem')
    .filter({ hasText: offer.flightNumber })
    .getByRole('button', { name: 'Seleccionar' })
    .click();
  await expect(page.getByRole('region', { name: 'Elige tus asientos' })).toBeVisible();
  await page.getByRole('button', { name: seat.seatNumber, exact: true }).click();
  await page.getByRole('link', { name: 'Continuar al pago' }).click();

  await page.getByLabel('Correo').fill('ana.e2e@skynova.test');
  await page.getByLabel('Celular').fill('3001234567');
  await page.getByLabel('Nombres').fill('Ana');
  await page.getByLabel('Apellidos').fill('Rojas');
  await page.getByLabel('N.º de documento').fill('1234567890');
  await page.getByLabel('Fecha de nacimiento').fill('1990-05-02');
  await page.getByRole('button', { name: 'Calcular total' }).click();
  await page.getByRole('button', { name: 'Pagar' }).click();

  await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible();
  await expect(page.getByText('Código de reserva')).toBeVisible();
  const code = page.locator('p.tracking-\\[0\\.3em\\]');
  await expect(code).toHaveText(/^[A-Z0-9]{6}$/);
  await expect(page.getByRole('img', { name: 'Código QR de la reserva' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toBeVisible();
});
