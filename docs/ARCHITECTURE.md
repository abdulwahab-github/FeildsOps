# FieldOps — Architecture Document

## System Overview

FieldOps is a Field Service Management Platform built as a monorepo with a clear separation between a REST API backend and a React SPA frontend. It runs fully locally with no paid services required.

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (SPA)                         │
│   React + Vite + TailwindCSS  │  React Query + Axios         │
└─────────────────────┬───────────────────────────────────────┘
                      │ HTTP/REST (JSON)
                      ▼
┌─────────────────────────────────────────────────────────────┐
│                     Express API Server                       │
│   Auth Middleware  │  Route Handlers  │  Service Layer       │
└─────────────────────┬───────────────────────────────────────┘
                      │ Prisma ORM
                      ▼
┌─────────────────────────────────────────────────────────────┐
│                      PostgreSQL 16                           │
│   users │ jobs │ job_notes │ notifications │ audit_logs      │
└─────────────────────────────────────────────────────────────┘
```

---

## Tech Stack Choices

### Backend: Node.js + Express + TypeScript

**Why Node.js?** Fast I/O performance, mature ecosystem for REST APIs, and strong typing with TypeScript makes it maintainable. Express is the most-used HTTP framework with excellent middleware support.

**Why TypeScript?** A multi-role system with complex data flows (jobs → users → notifications → audits) benefits enormously from compile-time type safety. It also makes the codebase self-documenting.

**Why not NestJS or Fastify?**
- NestJS adds significant boilerplate and learning curve for a single-engineer project
- Fastify would be marginally faster but Express has broader community support and the performance difference is irrelevant at this scale

### ORM: Prisma

**Why Prisma?**
- Type-safe query builder eliminates an entire class of runtime errors
- Migration system with version-controlled schema is exactly right for this domain
- The schema file serves as living documentation of the data model
- Auto-generated client means zero manual SQL for CRUD operations

**Why not TypeORM/Sequelize?** Both have notoriously confusing decorator syntax and less intuitive migration workflows than Prisma.

### Database: PostgreSQL

**Why PostgreSQL?**
- This domain is inherently relational: Jobs belong to Clients, assigned to Technicians, have Notes authored by Users, generate Notifications and AuditLogs — all with clear foreign key relationships
- ACID guarantees matter for job state transitions and financial audit trails
- Excellent JSON support if we ever need semi-structured metadata
- `jsonb` columns in audit_logs allow flexible old/new value storage

**Why not MongoDB?** The data model is too relational. Embedding all notes and audit entries inside a job document would balloon document size and make cross-cutting queries (e.g., "all activities by technician X") painful.

**Why not SQLite?** Good for prototypes, but PostgreSQL is the right production choice and docker-compose makes it trivially easy to run locally.

### Frontend: React + Vite + TypeScript

**Why React?** Largest ecosystem, best tooling, most job postings, widest team familiarity. The component model maps naturally to this UI (job cards, status badges, modals).

**Why Vite?** HMR is dramatically faster than Webpack/CRA. Cold starts under 1 second vs 10–30 seconds in CRA.

**Why TailwindCSS?** Utility-first CSS eliminates style naming decisions, keeps styles co-located with components, and the JIT compiler produces minimal CSS bundles. For an internal tool where "functional" is the goal, Tailwind is ideal.

**Why React Query?** Server state management (loading, caching, refetching, invalidation) is a solved problem with React Query. It eliminates the need for Redux or Context for remote data.

---

## Database Design Rationale

### Schema Overview

```
users (id, email, password, name, role, phone, isActive, deletedAt)
  │
  ├─── jobs (client) ─── jobs (technician) ─── jobs (createdBy)
  │         │
  │         ├─── job_notes (jobId, authorId, isInternal)
  │         ├─── notifications (jobId, userId)
  │         └─── audit_logs (jobId, userId)
  │
  └─── refresh_tokens (userId)
```

### Key Design Decisions

**Single `users` table with role column** — rather than separate `admins`, `technicians`, `clients` tables. Justification: all users share the same auth flow, the same contact fields, and role-based differences are handled in application logic. A polymorphic users table avoids complex joins and makes user management simpler.

**Soft deletes on `users` and `jobs`** — `deletedAt` timestamp instead of hard DELETE. Justification: audit trails require referential integrity. If a technician is deleted and we hard-delete their row, all their job history becomes orphaned. Soft deletes preserve history while marking records as inactive.

**`isInternal` flag on `job_notes`** — notes visible only to admin/technician, invisible to client. Justification: technicians need to record internal observations (parts needed, issues found) without confusing the client. This is a common pattern in service management platforms.

**`audit_logs` with `oldValue`/`newValue` as JSON** — flexible schema for recording any change. Justification: different entity types have different fields to track. Using JSON avoids creating separate audit tables per entity type while still allowing structured querying if needed.

**Separate `refresh_tokens` table** — rather than storing refresh tokens in the users table or in Redis. Justification: allows multiple concurrent sessions (mobile + desktop), enables per-device revocation, and requires no external service.

### Indexing Thoughts

The following indexes should be added for production:
- `jobs(clientId)` — frequent filter by client
- `jobs(technicianId)` — frequent filter by technician
- `jobs(status)` — frequent filter by status
- `jobs(deletedAt)` — all queries exclude deleted jobs
- `notifications(userId, isRead)` — unread count queries
- `audit_logs(jobId)` — job activity timeline queries
- `refresh_tokens(token)` — already a `@unique`, adds implicit index

---

## Auth Strategy

**JWT Access Tokens (15-minute expiry)** + **Opaque Refresh Tokens (7-day expiry)**

**Why short-lived access tokens?** If a token is stolen, the damage window is limited to 15 minutes. For an internal business platform, this is the right balance between security and UX.

**Why opaque refresh tokens?** Unlike JWT refresh tokens, opaque tokens can be instantly revoked (just delete from DB). This enables proper logout and per-session revocation without maintaining a blocklist.

**Why not sessions/cookies?** JWTs are stateless on the access side — the backend doesn't need to look up a session on every request. This makes horizontal scaling trivial if needed.

**Single auth flow for all roles** — all users log in via `/api/auth/login`. Role-based access is enforced in middleware after authentication. This simplifies the auth implementation considerably.

**Registration is invite-based** — Admins create users via `/api/users`. There's no public registration endpoint. Justification: this is an internal platform; clients are companies, not individuals registering themselves.

---

## Role Permissions Matrix

| Action                    | Admin | Technician | Client |
|---------------------------|-------|-----------|--------|
| Create job                | ✅    | ❌        | ✅ (own) |
| View all jobs             | ✅    | ❌        | ❌     |
| View own jobs             | ✅    | ✅        | ✅     |
| Assign technician         | ✅    | ❌        | ❌     |
| Update job metadata       | ✅    | ❌        | ✅ (PENDING only) |
| Update job status         | ✅    | ✅ (limited) | ❌  |
| Add public note           | ✅    | ✅ (own jobs) | ✅ (own jobs) |
| Add internal note         | ✅    | ✅ (own jobs) | ❌  |
| See internal notes        | ✅    | ✅ (own jobs) | ❌  |
| Delete job                | ✅    | ❌        | ❌     |
| View users                | ✅    | ❌        | ❌     |
| Create/deactivate users   | ✅    | ❌        | ❌     |
| View dashboard            | ✅    | ✅ (own)  | ✅ (limited) |
| View audit log            | ✅    | ❌        | ❌     |

**Technician status transitions:** ASSIGNED → IN_PROGRESS → ON_HOLD → COMPLETED only.

---

## Notification Strategy

**Decision: In-app notification log (database table) + console output**

**Why not email?** Email requires an SMTP service (SendGrid, SES, Mailgun) which introduces a paid dependency. The requirement says "must run locally without paid services."

**Why not webhooks?** Adds significant complexity (retry logic, signature verification, endpoint management) with no clear benefit for a single-company internal tool.

**Why not WebSockets?** Real-time push would be a nice UX improvement but requires additional infrastructure (Socket.io, Redis pub/sub) that is out of scope for this assessment.

**Current implementation:** When a job event occurs, the notification service:
1. Persists a notification record to the database (permanent, queryable)
2. Logs to console (simulates what would be an email trigger in production)

**Production upgrade path:** The `createNotification` function is the single point where notifications are generated. Adding email support (Nodemailer + SMTP) or a queue (BullMQ + Redis) requires changing only this service without touching business logic.

---

## What I Deliberately Did NOT Build

### Real-time Notifications (WebSockets)
Polling every 30 seconds via React Query satisfies the "be informed" requirement without the operational complexity of WebSocket infrastructure. This was a deliberate trade-off: simpler is more reliable, and real-time isn't specified in the requirements.

### Email Delivery
Keeping the system runnable locally without paid services was an explicit constraint. Console logging + DB storage satisfies the notification requirement. Nodemailer would be a 30-minute addition once an SMTP service is available.

### Fine-grained RBAC / Permission Tables
The role system is implemented as enum-based middleware checks rather than a permissions database. For a 3-role system with well-defined boundaries, a permissions table adds complexity without value. If roles were to become configurable at runtime, this decision should be revisited.

### Full-text Search
Job search uses `ILIKE` (case-insensitive pattern matching). PostgreSQL's `tsvector` full-text search would be better at scale but is unnecessary complexity for this dataset size.

---

## Data Integrity

**"Goes wrong" means:**
1. Application crashes mid-transaction
2. User deletes a record that other records reference
3. Concurrent updates to the same job

**How handled:**
- Soft deletes on users and jobs prevent orphaned references
- Prisma's transaction support (used for complex operations) provides atomicity
- Audit logs fire in a try/catch that never crashes the main request — logging failures shouldn't break business operations
- `onDelete: Cascade` on refresh_tokens ensures cleanup when users are removed
- Database constraints (foreign keys, unique email) enforce data integrity at the persistence layer
