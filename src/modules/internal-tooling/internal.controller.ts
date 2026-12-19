import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { globalAuditService } from './audit.service.js';

export async function internalController(fastify: FastifyInstance) {
  fastify.get('/api/v1/internal/audit-logs', async (request: FastifyRequest, reply: FastifyReply) => {
    const logs = globalAuditService.getLogs(50);
    return reply.code(200).send({ success: true, data: logs });
  });

  fastify.get('/api/v1/internal/health', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send({
      status: 'healthy',
      service: 'places-at-raya-backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });
}
