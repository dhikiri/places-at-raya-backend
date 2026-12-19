import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PaymentService } from './payment.service.js';
import { ValidationError } from '../../shared/errors.js';

export async function paymentsController(fastify: FastifyInstance, service: PaymentService) {
  fastify.post('/api/v1/payments/intents', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as any;
    const tx = await service.createPaymentIntent(body);
    return reply.code(201).send({ success: true, data: tx });
  });

  fastify.post('/api/v1/payments/webhook', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as any;
    if (!body || !body.eventId || !body.type) {
      throw new ValidationError('Invalid Stripe webhook payload format');
    }

    const result = await service.handleStripeWebhook(body);
    return reply.code(200).send({ success: true, data: result });
  });

  fastify.get('/api/v1/payments/transactions/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const tx = await service.getTransaction(id);
    return reply.code(200).send({ success: true, data: tx });
  });
}
