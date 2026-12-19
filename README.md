# Places at Raya — Backend Architecture PoC

Modular monolith backend proof-of-concept in **TypeScript** and **Node.js (Fastify)** designed around Domain-Driven Design (DDD) boundaries for curated travel discovery, reservations, payments, and supplier data ingestion.

## Architecture & Modules

```text
src/
├── server.ts                       # Fastify entrypoint, CORS, rate-limiting, route registration
├── shared/
│   ├── errors.ts                   # Domain error hierarchy (Validation, NotFound, Conflict)
│   └── idempotency.ts              # Idempotency-Key store for payment & booking safety
└── modules/
    ├── ai-search/                  # Conversational search & VectorSearchPort adapter
    ├── ingestion/                  # Batch supplier feed validation, normalization & indexing
    ├── reservations/               # Hold/Confirm/Cancel/Expire state machine & slot locks
    ├── payments/                   # Payment intents, idempotency & webhook handling
    └── internal-tooling/           # Audit logging & internal health endpoints
```

## Quick Start

```bash
npm ci
npm run typecheck
npm run build
npm test
```

- **Start compiled server:** `npm start`
- **Development mode:** `npm run dev`

## Documentation

- [SPEC_PLAN.md](./SPEC_PLAN.md) — System design, bounded contexts, and API contracts
- [QA_EVIDENCE.md](./QA_EVIDENCE.md) — Security review, concurrency notes, and QA findings
- [FINAL_REPORT.md](./FINAL_REPORT.md) — Delivery summary and verification results

## Post-MVP Production Notes

- Current stores (`InMemoryVectorStoreAdapter`, reservation `Map`/`Set` locks, and idempotency store) are scoped for fast deterministic testing; production deployment should swap them for **PostgreSQL (`pgvector`)** and **Redis (Redlock)**.
- Enable raw-body `Stripe-Signature` verification (`stripe.webhooks.constructEvent`) in `payments.controller.ts` before accepting live Stripe webhooks.
