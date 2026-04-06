# FieldOps — Field Service Management Platform

A full-stack internal platform for managing field service jobs, assigning technicians, and tracking progress — built as a take-home technical assessment.

---

## Quick Start

### Option A: Docker (Recommended — single command)

```bash
# 1. Clone / unzip the project
cd fieldops

# 2. Start everything
docker-compose up --build

# 3. Open the app
open http://localhost:5173
```

Docker will automatically:
- Start PostgreSQL
- Run database migrations
- Seed demo accounts
- Start the API on :4001
- Start the frontend on :5173

---

### Option B: Manual Setup

#### Prerequisites
- Node.js 20+
- PostgreSQL 14+ running locally

#### 1. Database Setup

```bash
# Create the database
psql -U postgres -c "CREATE DATABASE fieldops;"
```

#### 2. Backend

```bash
cd backend

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env and set your DATABASE_URL

# Run migrations
npx prisma migrate dev

# Generate Prisma client
npx prisma generate

# Seed demo data
npm run db:seed

# Start dev server
npm run dev
# API running at http://localhost:4000
```

#### 3. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Copy environment (defaults work for local dev)
cp .env.example .env

# Start dev server
npm run dev
# App running at http://localhost:5173
```

---

## Demo Accounts

| Role       | Email                      | Password    |
|------------|----------------------------|-------------|
| Admin      | admin@fieldops.com         | Admin123!   |
| Technician | john.tech@fieldops.com     | Tech123!    |
| Technician | sarah.tech@fieldops.com    | Tech123!    |
| Client     | acme@example.com           | Client123!  |
| Client     | globex@example.com         | Client123!  |

These are pre-loaded with sample jobs, notes, and notifications so you can explore the full platform immediately.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable               | Description                              | Default                        |
|------------------------|------------------------------------------|--------------------------------|
| `DATABASE_URL`         | PostgreSQL connection string             | `postgresql://postgres:password@localhost:5432/fieldops` |
| `JWT_SECRET`           | Access token signing secret (32+ chars)  | —                              |
| `JWT_REFRESH_SECRET`   | Refresh token signing secret (32+ chars) | —                              |
| `JWT_EXPIRES_IN`       | Access token TTL                         | `15m`                          |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL                      | `7d`                           |
| `PORT`                 | API server port                          | `4000`                         |
| `NODE_ENV`             | Environment                              | `development`                  |
| `FRONTEND_URL`         | CORS allowed origin                      | `http://localhost:5173`        |
| `BCRYPT_ROUNDS`        | Password hashing cost factor             | `12`                           |

### Frontend (`frontend/.env`)

| Variable       | Description       | Default                  |
|----------------|-------------------|--------------------------|
| `VITE_API_URL` | Backend API URL   | `http://localhost:4000`  |

---

## Project Structure

```
fieldops/
├── backend/
│   ├── src/
│   │   ├── controllers/      # Route handlers (auth, jobs, users, dashboard, notifications)
│   │   ├── middleware/       # Auth, error handling, rate limiting
│   │   ├── routes/           # Express router definitions
│   │   ├── services/         # Notification service, audit log service
│   │   ├── utils/            # Prisma client, JWT helpers, response helpers
│   │   ├── seed.ts           # Demo data seeder
│   │   └── index.ts          # Express app entry point
│   ├── prisma/
│   │   └── schema.prisma     # Database schema
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/       # AppLayout (sidebar, navigation)
│   │   │   └── ui/           # Reusable components (Modal, Badge, Spinner, etc.)
│   │   ├── context/          # AuthContext (user state, login/logout)
│   │   ├── pages/            # LoginPage, DashboardPage, JobsPage, JobDetailPage, etc.
│   │   ├── services/         # API client (axios + per-resource API objects)
│   │   ├── types/            # TypeScript interfaces and constants
│   │   └── App.tsx           # Router setup
│   ├── Dockerfile
│   └── package.json
├── docs/
│   └── ARCHITECTURE.md       # Full architecture document
├── docker-compose.yml
├── README.md
└── QUESTIONS.md
```

---

## API Endpoints

### Auth
| Method | Endpoint          | Description              |
|--------|-------------------|--------------------------|
| POST   | /api/auth/login   | Login, get tokens        |
| POST   | /api/auth/refresh | Refresh access token     |
| POST   | /api/auth/logout  | Revoke refresh token     |
| GET    | /api/auth/me      | Get current user         |

### Jobs
| Method | Endpoint                 | Description                        | Roles       |
|--------|--------------------------|------------------------------------|-------------|
| GET    | /api/jobs                | List jobs (scoped by role)         | All         |
| POST   | /api/jobs                | Create job                         | Admin, Client|
| GET    | /api/jobs/:id            | Get job detail                     | Scoped      |
| PATCH  | /api/jobs/:id            | Update job metadata                | Admin, Client|
| DELETE | /api/jobs/:id            | Soft delete job                    | Admin       |
| PATCH  | /api/jobs/:id/status     | Update job status                  | Admin, Tech |
| PATCH  | /api/jobs/:id/assign     | Assign technician                  | Admin       |
| PATCH  | /api/jobs/:id/unassign   | Remove technician                  | Admin       |
| POST   | /api/jobs/:id/notes      | Add note                           | All (scoped)|
| GET    | /api/jobs/:id/audit      | Get audit trail                    | Admin       |

### Users
| Method | Endpoint             | Description          | Roles |
|--------|----------------------|----------------------|-------|
| GET    | /api/users           | List all users       | Admin |
| POST   | /api/users           | Create user          | Admin |
| PATCH  | /api/users/:id       | Update user          | Admin/Self |
| DELETE | /api/users/:id       | Soft delete user     | Admin |
| GET    | /api/users/technicians | List technicians   | Auth  |
| GET    | /api/users/clients   | List clients         | Auth  |

### Notifications
| Method | Endpoint                         | Description            |
|--------|----------------------------------|------------------------|
| GET    | /api/notifications               | My notifications       |
| GET    | /api/notifications/unread-count  | Unread count           |
| PATCH  | /api/notifications/:id/read      | Mark one as read       |
| PATCH  | /api/notifications/mark-all-read | Mark all as read       |

### Dashboard
| Method | Endpoint                  | Description                |
|--------|---------------------------|----------------------------|
| GET    | /api/dashboard/admin      | Admin overview metrics     |
| GET    | /api/dashboard/technician | Technician workload stats  |

---

## Assumptions & Decisions

### Who can create a job?
- **Admins** can create jobs for any client and optionally assign a technician immediately.
- **Clients** can create jobs for themselves (no technician assignment — that's admin's job).
- **Technicians** cannot create jobs — they execute work, they don't commission it.

### Who can update a job?
- **Admins** can update any field at any time.
- **Clients** can only edit metadata (title, description) while the job is `PENDING`. Once assigned, they lose edit access.
- **Technicians** can only update status (not metadata).

### Job status transitions
- **Admin:** Can set any status freely.
- **Technician:** Can only set `IN_PROGRESS`, `ON_HOLD`, or `COMPLETED` — and only on jobs assigned to them.
- **Client:** Cannot change status (they observe, they don't control execution).

### Can a job be reassigned?
Yes — admins can reassign any job that is not `COMPLETED` or `CANCELLED`. Both the new and old technician (via notifications) are informed. If a technician is unavailable, the admin simply reassigns.

### Registration
Invite-only. Admins create user accounts. There's no public sign-up endpoint. Clients are companies/people already known to the business.

### Notifications
In-app notification log stored in the database. In development, notifications are also logged to the console (simulating what would be an email trigger). This satisfies the "relevant parties should be informed" requirement without needing paid email infrastructure.

---

## Trade-offs & What I'd Improve

### Accepted Trade-offs
- **No real-time push** — Notifications are polled every 30s. WebSockets would be better UX but require additional infrastructure.
- **Console "email" simulation** — Real email (Nodemailer) would be a 30-minute add once SMTP is available.
- **No file attachments** — Jobs can't have photos or documents attached. This is a common feature in FSM platforms.
- **No calendar/scheduling view** — Jobs with scheduled dates are listed but there's no calendar visualization.
- **Basic search** — Uses `ILIKE` instead of PostgreSQL full-text search.

### With More Time
- Add WebSocket support for real-time notifications
- Add a proper calendar/scheduler view for admin dispatching
- Implement job photo/document uploads (S3 or local disk)
- Add email notifications via Nodemailer
- Add CSV export for job reports
- Add pagination cursor-based pagination for better performance at scale
- Add comprehensive input validation with Zod
- Add integration tests (Supertest + test database)
- Add proper error boundary in the React frontend

---

## What's Missing

- **Email delivery** — Console logging simulates this
- **File attachments** on jobs
- **Calendar view** for scheduling
- **Unit/integration tests** — No test suite included due to time constraints
- **Proper input validation** — Basic validation exists but Zod schema validation would be more robust
- **Rate limiting on all endpoints** — Only auth endpoints are rate-limited currently
