import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/server.js';

describe('API Integration Tests', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  test('GET /api/v1/internal/health returns healthy', async () => {
    const response = await request(app.server).get('/api/v1/internal/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('healthy');
  });

  test('POST /api/v1/search/conversational returns recommendations', async () => {
    const response = await request(app.server)
      .post('/api/v1/search/conversational')
      .send({ query: 'luxury hotel in Tokyo' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.recommendations).toBeInstanceOf(Array);
    expect(response.body.data.recommendations.length).toBeGreaterThan(0);
    expect(response.body.data.recommendations[0].name).toBe('Aman Tokyo');
  });

  test('POST /api/v1/reservations creates a hold with idempotency key', async () => {
    const payload = {
      placeId: 'place-tokyo-1',
      userId: 'user-vip-1',
      timeSlot: { date: '2026-07-01', startTime: '18:00', endTime: '20:00' },
      partySize: 2,
      totalPrice: { currency: 'USD', amount: 25000 },
    };

    const response1 = await request(app.server)
      .post('/api/v1/reservations')
      .set('idempotency-key', 'idem-test-key-001')
      .send(payload);

    expect(response1.status).toBe(201);
    expect(response1.body.success).toBe(true);
    const reservationId = response1.body.data.id;

    // Repeat with same idempotency key
    const response2 = await request(app.server)
      .post('/api/v1/reservations')
      .set('idempotency-key', 'idem-test-key-001')
      .send(payload);

    expect(response2.status).toBe(201);
    expect(response2.body.data.id).toBe(reservationId);
  });
});
