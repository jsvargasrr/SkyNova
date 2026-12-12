import QRCode from 'qrcode';
import type { BookingView } from '@skynova/shared';

export function ticketPdf(booking: BookingView): Buffer {
  const lines = [
    'SkyNova',
    `Codigo ${booking.code ?? ''}`,
    `Total ${booking.totalCop} COP`,
    ...booking.flights.map(
      (flight) => `${flight.flightNumber} ${flight.origin}-${flight.destination}`,
    ),
    ...booking.passengers.map((passenger) => {
      const seats = [passenger.seatNumber, passenger.returnSeatNumber].filter(Boolean).join(' / ');
      return `${passenger.firstName} ${passenger.lastName}${seats ? ` ${seats}` : ''}`;
    }),
    ...booking.tickets.map((ticket) => `${ticket.passengerName} ${ticket.ticketNumber}`),
  ];
  const text = lines
    .map((line, index) => `BT /F1 12 Tf 48 ${740 - index * 18} Td (${escapePdf(line)}) Tj ET`)
    .join('\n');
  const content = `${text}\n${qrDrawing(booking.code ?? '')}`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

function qrDrawing(code: string): string {
  const qr = QRCode.create(`SKYNOVA:${code}`, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const scale = 4;
  const originX = 420;
  const originY = 620;
  const parts = ['0 0 0 rg'];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (!qr.modules.get(row, column)) continue;
      const x = originX + column * scale;
      const y = originY + (size - 1 - row) * scale;
      parts.push(`${x} ${y} ${scale} ${scale} re f`);
    }
  }
  return parts.join('\n');
}

function escapePdf(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}
