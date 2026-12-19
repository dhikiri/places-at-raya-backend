import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { AiSearchService } from './ai-search.service.js';
import { ValidationError } from '../../shared/errors.js';

export async function aiSearchController(fastify: FastifyInstance, service: AiSearchService) {
  fastify.post('/api/v1/search/conversational', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as { query?: string };
    if (!body || typeof body.query !== 'string' || body.query.trim() === '') {
      throw new ValidationError('Query string is required in request body');
    }

    const result = await service.conversationalSearch(body.query);
    return reply.code(200).send({
      success: true,
      data: result
    });
  });
}
