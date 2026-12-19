# Code Review & QA Evidence Report: Places at Raya Backend

**Target Repository:** `/data/home/projects/job-4-senior-backend-engineer-places-at-ra`  
**Reviewer:** Code Reviewer Specialist (Agency Engineering Division)  
**Date:** December 17, 2026  

---

## 1. Executive Summary

The **Places at Raya** backend is a well-structured TypeScript/Node.js modular monolith built on Fastify. It demonstrates clean separation of concerns across domain modules (`ai-search`, `ingestion`, `reservations`, `payments`, `internal-tooling`), clean dependency inversion via repository/port patterns (`VectorSearchPort`), and robust baseline unit and integration test suites. 

All existing tests pass successfully (`jest --runInBand`). However, to transition this service from a robust prototype/MVP to production-grade enterprise software, several critical security enhancements, persistence layer upgrades, and architectural hardening steps must be addressed.

---

## 2. Detailed Findings by Category

### A. Security
- 🔴 **Blocker: Missing Stripe Webhook Signature Verification**
  - **Location:** `src/modules/payments/payments.controller.ts` & `payment.service.ts`
  - **Why:** The webhook endpoint (`POST /api/v1/payments/webhook`) parses incoming JSON payloads directly without validating the `Stripe-Signature` header using `stripe.webhooks.constructEvent`. In production, this permits malicious actors to forge arbitrary `payment_intent.succeeded` or `payment_intent.failed` events, granting unverified reservation confirmations.
  - **Suggestion:** Implement raw body parsing and Stripe signature verification using the official Stripe Node SDK (`stripe.webhooks.constructEvent(req.rawBody, sig, webhookSecret)`).

- 🟡 **Suggestion: Overly Permissive CORS Configuration**
  - **Location:** `src/server.ts` (Line 24)
  - **Why:** `@fastify/cors` is registered with `{ origin: true }`, allowing requests from any origin.
  - **Suggestion:** Restrict CORS origins to trusted production frontend domains and specific client applications.

- 💭 **Nit: Global Rate Limiting Thresholds**
  - **Location:** `src/server.ts` (Line 25)
  - **Why:** A global rate limit of 100 requests per minute is applied uniformly. Sensitive endpoints (such as reservations and payments) may benefit from stricter, domain-specific rate limiting.

---

### B. Correctness & Concurrency
- 🟡 **Suggestion: In-Memory Concurrency Locks and Persistence**
  - **Location:** `src/modules/reservations/reservation.service.ts` & `ai-search/vector-search.port.ts`
  - **Why:** State is currently maintained in in-memory `Map` instances and `Set` locks. While effective for unit testing, this will fail in multi-instance horizontal deployments (cluster mode or Kubernetes pods) and data will be lost on container restarts.
  - **Suggestion:** Migrate to a persistent relational database (PostgreSQL with Prisma or TypeORM) utilizing ACID transactions, database row-level locks (`SELECT ... FOR UPDATE`), and distributed locking (Redis Redlock) for reservation time slot contention.

- 🟡 **Suggestion: Ingestion Batch Deduplication Performance**
  - **Location:** `src/modules/ingestion/ingestion.service.ts` (Line 35)
  - **Why:** For every item in an ingestion batch, `this.vectorStore.listAll()` is called to check for duplicates (`O(N * M)` time complexity).
  - **Suggestion:** Implement batch lookup or unique database constraints (`name` + `city`) to ensure scalable feed ingestion.

---

### C. Maintainability & Architecture
- 🟢 **Praise: Clean Modularity and Dependency Injection**
  - **Location:** `src/server.ts` & module files
  - **Why:** The separation into modular domain folders with explicit service classes and port interfaces (`VectorSearchPort`) is an exemplary application of hexagonal architecture principles in a TypeScript monolith.

- 💭 **Nit: Global Service Singletons**
  - **Location:** `src/shared/idempotency.ts` & `modules/internal-tooling/audit.service.ts`
  - **Why:** Global singletons like `globalIdempotencyStore` and `globalAuditService` are directly imported. Encapsulating them within Fastify decorators or container registration improves test isolation and lifecycle management.

---

### D. TypeScript Type Safety
- 🟡 **Suggestion: Loose Request Body Type Assertions**
  - **Location:** Controllers across `ai-search`, `ingestion`, `payments`, `reservations`
  - **Why:** Controllers frequently use `request.body as any` or partial type casts rather than Fastify's generic type parameters for request schemas (`FastifyRequest<{ Body: MyType }>`).
  - **Suggestion:** Leverage Fastify's generic request/reply typing combined with validation schemas (e.g., Zod or JSON Schema) for strict compile-time and runtime type safety.

---

### E. Testing & Quality Assurance
- 🟢 **Praise: Comprehensive Baseline Test Coverage**
  - **Location:** `tests/unit/domain.test.ts` and `tests/integration/api.test.ts`
  - **Why:** Key business workflows (conversational vector search, reservation concurrency locks, payment intents, webhooks, and idempotency keys) are thoroughly tested and pass reliably.

- 🟡 **Suggestion: Expand Edge Case Test Coverage**
  - **Why:** Additional test scenarios should be added for:
    1. Attempting to confirm an expired reservation hold.
    2. Cancelling non-existent or already cancelled reservations.
    3. Invalid Stripe webhook payloads and duplicate webhook event processing.
    4. Ingestion feed item validation failures.

---

## 3. Prioritized Action Items

1. **🔴 [Blocker]** Add cryptographic signature verification for Stripe webhooks in payment controllers.
2. **🟡 [Suggestion]** Replace in-memory `Map` stores and locks with PostgreSQL (`pgvector`) and Redis for production persistence and distributed concurrency control.
3. **🟡 [Suggestion]** Adopt robust schema validation (e.g., Zod) and strict Fastify request generic typing in controllers.
4. **🟡 [Suggestion]** Optimize ingestion batch duplication checks to avoid `O(N^2)` iterations over full inventory lists.
5. **💭 [Nit]** Refactor global singletons to Fastify decorated instances for cleaner test scoping.
