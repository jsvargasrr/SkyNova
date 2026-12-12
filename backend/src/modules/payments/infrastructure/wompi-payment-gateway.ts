import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PaymentUnavailableError } from '../application/payment-errors';
import {
  PaymentGateway,
  type PaymentCharge,
  type PaymentDecision,
} from '../application/payment-gateway';
import { readPaymentSettings, wompiReady } from '../wompi-settings';

interface MerchantInfo {
  data?: {
    presigned_acceptance?: { acceptance_token?: string; permalink?: string };
    presigned_personal_data_auth?: { acceptance_token?: string; permalink?: string };
  };
}

@Injectable()
export class WompiPaymentGateway extends PaymentGateway {
  async charge(charge: PaymentCharge): Promise<PaymentDecision> {
    const settings = readPaymentSettings();
    if (!wompiReady(settings) || !charge.card) {
      throw new PaymentUnavailableError();
    }

    const merchant = await this.request<MerchantInfo>(settings.apiUrl, '/merchants/info', {
      headers: { 'x-merchant-public-key': settings.publicKey },
    });
    const acceptance = merchant.data?.presigned_acceptance?.acceptance_token;
    const personal = merchant.data?.presigned_personal_data_auth?.acceptance_token;
    if (!acceptance || !personal)
      throw new PaymentUnavailableError('Wompi acceptance tokens missing');

    const token = await this.request<{ data?: { id?: string; status?: string } }>(
      settings.apiUrl,
      '/tokens/cards',
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${settings.publicKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          number: charge.card.number,
          cvc: charge.card.cvc,
          exp_month: charge.card.expMonth,
          exp_year: charge.card.expYear,
          card_holder: charge.card.holder,
        }),
      },
    );
    if (!token.data?.id || token.data.status !== 'CREATED') {
      return { provider: 'wompi', status: 'FAILED', providerReference: null };
    }

    const amountInCents = charge.amountCop * 100;
    const reference = paymentReference(charge.bookingId, charge.idempotencyKey);
    const signature = createHash('sha256')
      .update(`${reference}${amountInCents}COP${settings.integritySecret}`)
      .digest('hex');
    const created = await this.request<{ data?: { id?: string; status?: string } }>(
      settings.apiUrl,
      '/transactions',
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${settings.privateKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          acceptance_token: acceptance,
          accept_personal_auth: personal,
          amount_in_cents: amountInCents,
          currency: 'COP',
          customer_email: charge.customerEmail,
          reference,
          signature,
          payment_method: { type: 'CARD', token: token.data.id, installments: 1 },
        }),
      },
    );
    const transactionId = created.data?.id;
    if (!transactionId) return { provider: 'wompi', status: 'FAILED', providerReference: null };

    const status = await this.waitForStatus(settings.apiUrl, settings.privateKey, transactionId);
    return {
      provider: 'wompi',
      status:
        status === 'APPROVED'
          ? 'APPROVED'
          : status === 'DECLINED' || status === 'VOIDED'
            ? 'DECLINED'
            : 'FAILED',
      providerReference: transactionId,
    };
  }

  private async waitForStatus(apiUrl: string, privateKey: string, id: string): Promise<string> {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const current = await this.request<{ data?: { status?: string } }>(
        apiUrl,
        `/transactions/${id}`,
        { headers: { authorization: `Bearer ${privateKey}` } },
      );
      const status = current.data?.status ?? 'PENDING';
      if (status !== 'PENDING') return status;
      await delay(1000);
    }
    return 'PENDING';
  }

  private async request<T>(apiUrl: string, path: string, init: RequestInit): Promise<T> {
    const response = await fetch(`${apiUrl}${path}`, init);
    if (!response.ok) throw new PaymentUnavailableError('Wompi request failed');
    return (await response.json()) as T;
  }
}

export function paymentReference(bookingId: string, idempotencyKey: string): string {
  return `skynova-${bookingId}-${idempotencyKey}`;
}

export function parsePaymentReference(
  reference: string,
): { bookingId: string; idempotencyKey: string } | null {
  const match = /^skynova-([0-9a-f-]{36})-([0-9a-f-]{36})$/i.exec(reference);
  if (!match?.[1] || !match[2]) return null;
  return { bookingId: match[1], idempotencyKey: match[2] };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
