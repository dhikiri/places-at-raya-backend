export type ReservationStatus = 'HELD' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export interface TimeSlot {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface PriceAmount {
  currency: string;
  amount: number; // in cents or standard decimal
}

export interface Reservation {
  id: string;
  placeId: string;
  userId: string;
  timeSlot: TimeSlot;
  partySize: number;
  totalPrice: PriceAmount;
  status: ReservationStatus;
  confirmationCode?: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
