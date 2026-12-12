import { Controller, Get } from '@nestjs/common';
import type { PaymentConfig } from '@skynova/shared';
import { readPaymentSettings, wompiReady } from '../wompi-settings';

@Controller('payments')
export class PaymentsController {
  @Get('config')
  async config(): Promise<PaymentConfig> {
    const settings = readPaymentSettings();
    if (settings.provider !== 'wompi') {
      return { provider: 'mock', ready: true, termsUrl: null, personalDataUrl: null };
    }
    if (!wompiReady(settings)) {
      return { provider: 'wompi', ready: false, termsUrl: null, personalDataUrl: null };
    }
    const response = await fetch(`${settings.apiUrl}/merchants/info`, {
      headers: { 'x-merchant-public-key': settings.publicKey },
    });
    if (!response.ok) {
      return { provider: 'wompi', ready: false, termsUrl: null, personalDataUrl: null };
    }
    const body = (await response.json()) as {
      data?: {
        presigned_acceptance?: { permalink?: string };
        presigned_personal_data_auth?: { permalink?: string };
      };
    };
    return {
      provider: 'wompi',
      ready: true,
      termsUrl: body.data?.presigned_acceptance?.permalink ?? null,
      personalDataUrl: body.data?.presigned_personal_data_auth?.permalink ?? null,
    };
  }
}
