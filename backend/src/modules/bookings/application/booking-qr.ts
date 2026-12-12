import QRCode from 'qrcode';

export function bookingQrSvg(code: string): Promise<string> {
  return QRCode.toString(`SKYNOVA:${code}`, { type: 'svg', margin: 1, width: 180 });
}

export function bookingQrPng(code: string): Promise<Buffer> {
  return QRCode.toBuffer(`SKYNOVA:${code}`, { type: 'png', margin: 1, width: 180 });
}
