import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';

import { InMemoryVectorStoreAdapter } from './modules/ai-search/vector-search.port.js';
import { AiSearchService } from './modules/ai-search/ai-search.service.js';
import { aiSearchController } from './modules/ai-search/ai-search.controller.js';

import { IngestionService } from './modules/ingestion/ingestion.service.js';
import { ingestionController } from './modules/ingestion/ingestion.controller.js';

import { ReservationService } from './modules/reservations/reservation.service.js';
import { reservationsController } from './modules/reservations/reservations.controller.js';

import { PaymentService } from './modules/payments/payment.service.js';
import { paymentsController } from './modules/payments/payments.controller.js';

import { internalController } from './modules/internal-tooling/internal.controller.js';
import { AppError } from './shared/errors.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // Shared singletons / adapters
  const vectorStore = new InMemoryVectorStoreAdapter();
  const aiSearchService = new AiSearchService(vectorStore);
  const ingestionService = new IngestionService(vectorStore);
  const reservationService = new ReservationService();
  const paymentService = new PaymentService();

  // Seed sample initial place for testing
  await vectorStore.savePlace({
    id: 'place-tokyo-1',
    name: 'Aman Tokyo',
    description: 'Ultra-luxury sanctuary high above the Otemachi district with panoramic views of the city.',
    city: 'Tokyo',
    country: 'Japan',
    coordinates: { latitude: 35.6895, longitude: 139.6917 },
    category: 'Hotel',
    amenities: ['Spa', 'Pool', 'Fine Dining', 'City View'],
    curatedScore: 98,
    embedding: new Array(1536).fill(0.1),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Register controllers
  await app.register((instance) => aiSearchController(instance, aiSearchService));
  await app.register((instance) => ingestionController(instance, ingestionService));
  await app.register((instance) => reservationsController(instance, reservationService));
  await app.register((instance) => paymentsController(instance, paymentService));
  await app.register(internalController);

  // Global Error Handler
  app.setErrorHandler((error, request, reply) => {
    app.log.error(error);
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      });
    }

    return reply.code(500).send({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An unexpected error occurred',
      },
    });
  });

  return app;
}

// Start server if run directly
if (process.env.NODE_ENV !== 'test') {
  buildApp().then((app) => {
    const port = Number(process.env.PORT) || 3000;
    app.listen({ port, host: '0.0.0.0' }, (err, address) => {
      if (err) {
        app.log.error(err);
        process.exit(1);
      }
      console.log(`Places at Raya Backend server listening at ${address}`);
    });
  });
}
