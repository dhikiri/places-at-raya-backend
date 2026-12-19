import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { IngestionService } from './ingestion.service.js';
import { ValidationError } from '../../shared/errors.js';

export async function ingestionController(fastify: FastifyInstance, service: IngestionService) {
  fastify.post('/api/v1/ingestion/trigger', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as { items?: any[] };
    if (!body || !Array.isArray(body.items)) {
      throw new ValidationError('Request body must contain an "items" array');
    }

    const result = await service.ingestBatch(body.items);
    return reply.code(200).send({
      success: true,
      data: result
    });
  });
}
