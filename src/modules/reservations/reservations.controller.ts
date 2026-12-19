import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ReservationService } from './reservation.service.js';
import { globalIdempotencyStore } from '../../shared/idempotency.js';

export async function reservationsController(fastify: FastifyInstance, service: ReservationService) {
  fastify.post('/api/v1/reservations', async (request: FastifyRequest, reply: FastifyReply) => {
    const idempotencyKey = request.headers['idempotency-key'] as string;
    if (idempotencyKey) {
      const cached = globalIdempotencyStore.get(idempotencyKey);
      if (cached) {
        return reply.code(cached.statusCode).send(cached.responseBody);
      }
    }

    const body = request.body as any;
    const reservation = await service.createHold(body);

    const responseBody = { success: true, data: reservation };
    if (idempotencyKey) {
      globalIdempotencyStore.set(idempotencyKey, 201, responseBody);
    }

    return reply.code(201).send(responseBody);
  });

  fastify.post('/api/v1/reservations/:id/confirm', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { paymentReference?: string };
    const reservation = await service.confirmReservation(id, body.paymentReference || 'ref_stripe_mock');

    return reply.code(200).send({ success: true, data: reservation });
  });

  fastify.post('/api/v1/reservations/:id/cancel', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const reservation = await service.cancelReservation(id);

    return reply.code(200).send({ success: true, data: reservation });
  });

  fastify.get('/api/v1/reservations/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const reservation = await service.getReservation(id);

    return reply.code(200).send({ success: true, data: reservation });
  });
}
