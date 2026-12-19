export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export interface Money {
  currency: string;
  amount: number; // in cents
}

export interface PaymentTransaction {
  id: string;
  reservationId: string;
  userId: string;
  amount: Money;
  status: PaymentStatus;
  stripeChargeId?: string;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}
