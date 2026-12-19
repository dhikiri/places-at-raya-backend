import { InMemoryVectorStoreAdapter } from '../../src/modules/ai-search/vector-search.port.js';
import { AiSearchService } from '../../src/modules/ai-search/ai-search.service.js';
import { IngestionService } from '../../src/modules/ingestion/ingestion.service.js';
import { ReservationService } from '../../src/modules/reservations/reservation.service.js';
import { PaymentService } from '../../src/modules/payments/payment.service.js';

describe('Domain Unit Tests', () => {
  let vectorStore: InMemoryVectorStoreAdapter;
  let aiSearch: AiSearchService;
  let ingestion: IngestionService;
  let reservations: ReservationService;
  let payments: PaymentService;

  beforeEach(() => {
    vectorStore = new InMemoryVectorStoreAdapter();
    aiSearch = new AiSearchService(vectorStore);
    ingestion = new IngestionService(vectorStore);
    reservations = new ReservationService();
    payments = new PaymentService();
  });

  test('Ingestion and AI conversational search', async () => {
    const feed = [
      {
        externalId: 'ext-1',
        name: 'Le Bristol Paris',
        description: 'Palace hotel on Rue du Faubourg Saint-Honoré with Michelin-starred dining.',
        city: 'Paris',
        country: 'France',
        latitude: 48.87,
        longitude: 2.31,
        category: 'Hotel',
        amenities: ['Spa', 'Michelin Dining', 'Pool'],
        curatedScore: 99,
      }
    ];

    const result = await ingestion.ingestBatch(feed);
    expect(result.ingestedCount).toBe(1);

    const searchRes = await aiSearch.conversationalSearch('luxury hotel in Paris');
    expect(searchRes.recommendations.length).toBeGreaterThan(0);
    expect(searchRes.recommendations[0].name).toBe('Le Bristol Paris');
  });

  test('Reservations lifecycle & concurrency locks', async () => {
    const timeSlot = { date: '2026-06-01', startTime: '19:00', endTime: '21:00' };
    const price = { currency: 'USD', amount: 15000 };

    const hold1 = await reservations.createHold({
      placeId: 'place-1',
      userId: 'user-1',
      timeSlot,
      partySize: 2,
      totalPrice: price,
    });

    expect(hold1.status).toBe('HELD');

    // Concurrent hold for same slot should throw conflict
    await expect(
      reservations.createHold({
        placeId: 'place-1',
        userId: 'user-2',
        timeSlot,
        partySize: 2,
        totalPrice: price,
      })
    ).rejects.toThrow();

    const confirmed = await reservations.confirmReservation(hold1.id, 'ref_123');
    expect(confirmed.status).toBe('CONFIRMED');
    expect(confirmed.confirmationCode).toBeDefined();

    const cancelled = await reservations.cancelReservation(hold1.id);
    expect(cancelled.status).toBe('CANCELLED');
  });

  test('Payment intent and webhook reconciliation', async () => {
    const tx = await payments.createPaymentIntent({
      reservationId: 'res-123',
      userId: 'user-1',
      amount: { currency: 'USD', amount: 15000 },
    });

    expect(tx.status).toBe('PENDING');

    const webhookRes = await payments.handleStripeWebhook({
      eventId: 'evt_1',
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'ch_123',
          metadata: { paymentTransactionId: tx.id },
          amount_received: 15000,
          status: 'succeeded',
        },
      },
    });

    expect(webhookRes.processed).toBe(true);

    const updatedTx = await payments.getTransaction(tx.id);
    expect(updatedTx.status).toBe('SUCCEEDED');
    expect(updatedTx.stripeChargeId).toBe('ch_123');
  });
});
