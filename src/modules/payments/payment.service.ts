import { PaymentTransaction, PaymentStatus, Money } from './payment.entity.js';
import { ValidationError, NotFoundError, ConflictError } from '../../shared/errors.js';
import { v4 as uuidv4 } from 'uuid';

export class PaymentService {
  private transactions = new Map<string, PaymentTransaction>();
  private processedWebhooks = new Set<string>(); // For webhook idempotency/reconciliation

  public async createPaymentIntent(data: {
    reservationId: string;
    userId: string;
    amount: Money;
  }): Promise<PaymentTransaction> {
    if (!data.reservationId || !data.userId || !data.amount || data.amount.amount <= 0) {
      throw new ValidationError('Invalid payment intent parameters');
    }

    const txId = uuidv4();
    const now = new Date();
    const transaction: PaymentTransaction = {
      id: txId,
      reservationId: data.reservationId,
      userId: data.userId,
      amount: data.amount,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    this.transactions.set(txId, transaction);
    return transaction;
  }

  public async handleStripeWebhook(event: {
    eventId: string;
    type: string;
    data: {
      object: {
        id: string;
        metadata?: { reservationId?: string; paymentTransactionId?: string };
        amount_received?: number;
        status?: string;
      };
    };
  }): Promise<{ processed: boolean; message: string }> {
    const eventId = event.eventId;
    if (this.processedWebhooks.has(eventId)) {
      return { processed: false, message: 'Webhook event already processed (idempotent duplicate)' };
    }

    this.processedWebhooks.add(eventId);

    const obj = event.data.object;
    const txId = obj.metadata?.paymentTransactionId;

    if (event.type === 'payment_intent.succeeded') {
      if (txId && this.transactions.has(txId)) {
        const tx = this.transactions.get(txId)!;
        tx.status = 'SUCCEEDED';
        tx.stripeChargeId = obj.id;
        tx.updatedAt = new Date();
        this.transactions.set(txId, tx);
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      if (txId && this.transactions.has(txId)) {
        const tx = this.transactions.get(txId)!;
        tx.status = 'FAILED';
        tx.stripeChargeId = obj.id;
        tx.updatedAt = new Date();
        this.transactions.set(txId, tx);
      }
    }

    return { processed: true, message: `Successfully handled webhook type ${event.type}` };
  }

  public async getTransaction(txId: string): Promise<PaymentTransaction> {
    const tx = this.transactions.get(txId);
    if (!tx) {
      throw new NotFoundError(`Payment transaction ${txId} not found`);
    }
    return tx;
  }
}
