# SPEC_PLAN.md: Senior Backend Engineer, Places at Raya

## 1. Executive Summary & Architecture Overview

**Places at Raya** is a consumer-facing travel discovery and booking product that brings travel to life through curated recommendations, conversational AI search, real-time reservations, and seamless payment and onboarding flows. 

The backend architecture is built on a **Modular Monolith transitioning to domain-aligned services in TypeScript and Node.js**. This design balances startup velocity with domain isolation, ensuring strict separation between core business logic (Hexagonal Architecture / Ports & Adapters) and infrastructure/external adapters (LLMs, payment gateways, travel supplier APIs, vector databases).

### Key Architectural Drivers
- **Low-latency Conversational AI & Search**: Vector similarity search combined with LLM intent parsing and structured retrieval-augmented generation (RAG).
- **High-concurrency Real-time Reservations**: Idempotent booking pipelines, distributed locking, and optimistic concurrency control for inventory management.
- **Robust Data Ingestion**: Asynchronous event-driven ingestion pipelines handling partner data feeds, normalization, deduplication, and vector embedding generation.
- **Secure Payments & Onboarding**: PCI-compliant payment integrations (Stripe), idempotent webhook processing, and tiered KYC/onboarding workflows.
- **Developer Ergonomics**: Strict TypeScript interfaces, clean domain boundaries, comprehensive automated testing, and observability (OpenTelemetry).

---

## 2. System Components & Bounded Contexts

Using Domain-Driven Design (DDD), the system is divided into five core Bounded Contexts:

```
+-----------------------------------------------------------------------------------+
|                                 PLACES AT RAYA                                    |
|                               (Modular Monolith)                                  |
+-----------------------------------------------------------------------------------+
       |                  |                  |                  |                |
       v                  v                  v                  v                v
+--------------+  +---------------+  +---------------+  +--------------+  +-------------+
| AI & Search  |  | Data Ingestion|  | Reservations  |  | Payments &   |  | Internal    |
| Context      |  | Pipeline      |  | Context       |  | Onboarding   |  | Tooling     |
+--------------+  +---------------+  +---------------+  +--------------+  +-------------+
```

### 2.1 AI & Search Context
- **Responsibility**: Natural language processing, semantic search, intent classification, prompt management, and RAG retrieval over curated place embeddings.
- **Ports & Adapters**: `LLMProviderPort` (OpenAI/Anthropic adapters), `VectorSearchPort` (Pinecone/pgvector adapters), `PlaceRetrievalPort`.

### 2.2 Data Ingestion Pipeline Context
- **Responsibility**: Ingesting raw supplier feeds (JSON/CSV/APIs), schema validation, normalization, deduplication, and asynchronous embedding generation.
- **Architecture**: Event-driven worker queues (BullMQ / Redis) with idempotent batch processing and dead-letter queues (DLQ).

### 2.3 Reservations Context
- **Responsibility**: Real-time availability checks, slot locking, reservation lifecycle management (Hold -> Confirmed -> Cancelled), and supplier synchronization.
- **Architecture**: Distributed state machine with Redis distributed locks and PostgreSQL row-level locking for inventory invariants.

### 2.4 Payments & Onboarding Context
- **Responsibility**: Customer onboarding, KYC verification, payment intent lifecycle, webhook reconciliation, and refund management.
- **Integration**: Stripe API integration with cryptographically verified webhook signatures and idempotent ledger transactions.

### 2.5 Internal Tooling Context
- **Responsibility**: Content curation dashboards, supplier management, analytics reporting, feature flag administration, and audit logs.
- **Architecture**: Role-based access control (RBAC) API layer backed by modular monolith services.

---

## 3. Domain Models & Aggregates

### 3.1 Place & Curation Aggregate (AI & Search Context)
- **Root Entity**: `Place`
- **Value Objects**: `GeoCoordinates`, `CuratedScore`, `AmenityTag`, `EmbeddingVector`.
- **Invariants**: Every place must have valid geo-coordinates, at least one category tag, and a synchronized vector embedding before being searchable.

### 3.2 Reservation Aggregate (Reservations Context)
- **Root Entity**: `Reservation`
- **Entities**: `ReservationItem`, `TravelerProfile`.
- **Value Objects**: `TimeSlot`, `PriceAmount`, `ConfirmationCode`.
- **Invariants**: 
  - A reservation cannot exceed available inventory slots.
  - Expired provisional holds (e.g., > 10 minutes unpaid) automatically release inventory.
  - Confirmed reservations require a valid payment transaction reference.

### 3.3 Payment Transaction Aggregate (Payments Context)
- **Root Entity**: `PaymentTransaction`
- **Value Objects**: `Money`, `PaymentStatus` (PENDING, SUCCEEDED, FAILED, REFUNDED), `StripeChargeId`.
- **Invariants**: Amount must be strictly positive; state transitions follow a strict DAG (Directed Acyclic Graph).

---

## 4. API & Integration Contracts

### 4.1 Core API Specifications (REST & GraphQL)
- **Transport**: JSON over HTTPS for REST endpoints; GraphQL for flexible client-driven conversational UI and search queries.
- **Authentication**: JWT-based Bearer tokens with short expiration and refresh token rotation; API keys for server-to-server internal tooling.
- **Rate Limiting**: Sliding window rate limiter (Redis-backed) per IP and authenticated user ID.

### 4.2 Key Endpoint Definitions
- `POST /api/v1/search/conversational` — Natural language search query -> returns structured recommendations and RAG response.
- `POST /api/v1/reservations` — Creates a provisional booking hold and initiates checkout.
- `POST /api/v1/payments/webhook` — Receives and idempotently processes Stripe webhook events.
- `POST /api/v1/ingestion/trigger` — Internal admin trigger for batch supplier ingestion sync.

---

## 5. Data Architecture & Persistence

- **Primary Relational Database**: PostgreSQL (Neon/AWS RDS) for transactional data (Users, Reservations, Payments, Core Places metadata) with strict foreign key constraints and ACID guarantees.
- **Vector Database**: pgvector (integrated into PostgreSQL) or Pinecone for high-dimensional place embeddings and cosine similarity search.
- **Caching & Locks**: Redis Cluster for distributed locking (Redlock algorithm for reservations), session storage, and rate-limiting counters.
- **Object Storage**: AWS S3 for media assets, supplier raw files, and compliance audit logs.

---

## 6. Scalability, Reliability & Security

### 6.1 Reliability & Fault Tolerance
- **Idempotency**: All mutation APIs (reservations, payments) require client-provided `Idempotency-Key` headers stored in Redis with 24-hour TTL.
- **Circuit Breakers**: Opossum library wrapping third-party supplier API calls and LLM providers to prevent cascading failures.
- **Retries with Exponential Backoff**: Applied to ingestion pipelines, notification dispatches, and external payment confirmations.

### 6.2 Security & Compliance
- **Data Protection**: AES-256 encryption at rest; TLS 1.3 in transit.
- **PCI-DSS Compliance**: Tokenized payment processing via Stripe SDKs (no raw credit card data touches the Raya application servers).
- **Audit Logging**: Immutable audit logs for all administrative actions and financial state changes.

---

## 7. Development, Testing & Verification Commands

### 7.1 Tech Stack & Tooling
- **Language**: TypeScript (Node.js v20+ LTS)
- **Framework**: Fastify or NestJS (Modular architecture)
- **Testing**: Jest (Unit & Integration tests), Supertest (API tests), Testcontainers (PostgreSQL & Redis integration testing)
- **Linting & Formatting**: ESLint, Prettier, TypeScript compiler (`tsc --noEmit`)

### 7.2 Verification Commands
```bash
# Install dependencies
npm ci

# Type checking
npm run typecheck

# Run unit and integration tests
npm test

# Run test coverage report
npm run test:coverage

# Build the application
npm run build

# Start development server with hot reload
npm run dev
```

---

## 8. Architectural Decision Records (ADRs)

### ADR-001: Modular Monolith over Initial Microservices
- **Status**: Accepted
- **Context**: Places is growing rapidly, requiring rapid feature iteration across AI search, reservations, and payments. Microservices introduce distributed transaction overhead, network latency, and operational complexity that is unwarranted for our current team size.
- **Decision**: Adopt a strict **Modular Monolith** architecture with clear domain boundaries enforced via TypeScript module boundaries and dependency rules.
- **Consequences**: Easier refactoring, single deployment unit, simplified debugging, and clean migration path to microservices when domain scale demands it.

### ADR-002: Use of pgvector for Semantic Search
- **Status**: Accepted
- **Context**: Conversational AI and search require fast vector similarity search alongside structured relational metadata for places.
- **Decision**: Use `pgvector` extension within our primary PostgreSQL instance instead of introducing a standalone vector database.
- **Consequences**: Reduces infrastructure operational overhead, ensures transactional consistency between relational place attributes and vector embeddings, and simplifies backup/recovery procedures.
