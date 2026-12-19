import { Reservation, ReservationStatus, TimeSlot, PriceAmount } from './reservation.entity.js';
import { ValidationError, NotFoundError, ConflictError } from '../../shared/errors.js';
import { v4 as uuidv4 } from 'uuid';

export class ReservationService {
  private reservations = new Map<string, Reservation>();
  private locks = new Set<string>(); // Simulated distributed locks (Redis Redlock)

  public async createHold(data: {
    placeId: string;
    userId: string;
    timeSlot: TimeSlot;
    partySize: number;
    totalPrice: PriceAmount;
  }): Promise<Reservation> {
    if (!data.placeId || !data.userId || !data.timeSlot || !data.partySize || !data.totalPrice) {
      throw new ValidationError('Missing required reservation fields');
    }

    const lockKey = `lock:place:${data.placeId}:${data.timeSlot.date}:${data.timeSlot.startTime}`;
    if (this.locks.has(lockKey)) {
      throw new ConflictError('Time slot is currently locked by another booking transaction');
    }

    // Check if an active HELD or CONFIRMED reservation already exists for this place and timeslot
    for (const res of this.reservations.values()) {
      if (
        res.placeId === data.placeId &&
        (res.status === 'HELD' || res.status === 'CONFIRMED') &&
        res.timeSlot.date === data.timeSlot.date &&
        res.timeSlot.startTime === data.timeSlot.startTime &&
        (res.status === 'CONFIRMED' || new Date() < res.expiresAt)
      ) {
        throw new ConflictError('Time slot is already held or reserved');
      }
    }

    // Acquire lock
    this.locks.add(lockKey);

    try {
      const reservationId = uuidv4();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 min hold expiry

      const reservation: Reservation = {
        id: reservationId,
        placeId: data.placeId,
        userId: data.userId,
        timeSlot: data.timeSlot,
        partySize: data.partySize,
        totalPrice: data.totalPrice,
        status: 'HELD',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      };

      this.reservations.set(reservationId, reservation);
      return reservation;
    } finally {
      // Release lock
      this.locks.delete(lockKey);
    }
  }

  public async confirmReservation(reservationId: string, paymentReference: string): Promise<Reservation> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new NotFoundError(`Reservation ${reservationId} not found`);
    }

    if (reservation.status !== 'HELD') {
      throw new ConflictError(`Reservation cannot be confirmed from status: ${reservation.status}`);
    }

    if (new Date() > reservation.expiresAt) {
      reservation.status = 'EXPIRED';
      reservation.updatedAt = new Date();
      throw new ConflictError('Reservation hold has expired');
    }

    reservation.status = 'CONFIRMED';
    reservation.confirmationCode = `RAYA-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    reservation.updatedAt = new Date();

    this.reservations.set(reservationId, reservation);
    return reservation;
  }

  public async cancelReservation(reservationId: string): Promise<Reservation> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new NotFoundError(`Reservation ${reservationId} not found`);
    }

    if (reservation.status === 'CANCELLED' || reservation.status === 'EXPIRED') {
      throw new ConflictError(`Reservation is already ${reservation.status}`);
    }

    reservation.status = 'CANCELLED';
    reservation.updatedAt = new Date();

    this.reservations.set(reservationId, reservation);
    return reservation;
  }

  public async getReservation(reservationId: string): Promise<Reservation> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new NotFoundError(`Reservation ${reservationId} not found`);
    }
    return reservation;
  }
}
