# QUESTIONS.md — Clarification Questions

These are questions I would have asked before starting, had this been a real project kickoff.

---

## 1. User Management

**Q: How do clients get accounts — do they self-register or does an admin invite them?**
*Decision made: Invite-only (admin creates all accounts). Rationale: this is an internal platform for known business clients, not a public SaaS.*

**Q: Can a technician be a client (same person wears both hats)?**
*Decision made: No. One account = one role. Changing roles requires admin intervention.*

**Q: Should deactivated users' jobs and history be preserved?**
*Decision made: Yes. Soft deletes only. All historical data remains intact for audit purposes.*

---

## 2. Jobs

**Q: Is there a concept of job "types" or "categories" (e.g., repair vs. inspection vs. installation)?**
*Decision made: Not implemented. Used `priority` (LOW/NORMAL/HIGH/URGENT) as a proxy. Job types would be a natural addition.*

**Q: Can one job be split across multiple technicians (crew jobs)?**
*Decision made: No — one assigned technician per job. Multi-technician jobs would require a join table and add significant UI complexity.*

**Q: What happens when a technician calls in sick — does the job automatically revert to unassigned?**
*Decision made: No automatic reversion. Admin must manually reassign. An automated "technician unavailable" flow would require scheduling/availability tracking that is out of scope.*

**Q: Are there SLAs or response time targets that should trigger alerts?**
*Decision made: Not implemented. The `overdueJobs` metric on the dashboard surfaces jobs past their `scheduledAt` date, which is a basic proxy for SLA tracking.*

**Q: Should completed jobs be editable/reopenable?**
*Decision made: No. Completed and Cancelled jobs are terminal states. Reopening would require a new job.*

---

## 3. Notifications

**Q: Should clients receive SMS notifications, not just email?**
*Decision made: Not implemented. The notification service is designed to be extensible — adding Twilio SMS would be one additional function call in `notification.service.ts`.*

**Q: Should there be a notification preference center (opt-in/opt-out per event type)?**
*Decision made: Not implemented. All users receive notifications for all relevant events. A preferences table would be a natural next step.*

---

## 4. Business Rules

**Q: Is there a maximum number of jobs a technician can be assigned simultaneously?**
*Decision made: No cap enforced. The dashboard shows technician workload so admins can make informed assignment decisions.*

**Q: Do clients see technician contact information (phone/email) after assignment?**
*Decision made: Yes — the job detail page shows the assigned technician's name, email, and phone. This seems standard for a service platform.*

**Q: Can clients cancel their own jobs?**
*Decision made: No. Clients can edit PENDING jobs (title, description) but cannot cancel. Only admins can cancel, as cancellation may have billing implications.*

---

## 5. Technical

**Q: Is there an existing design system or branding we should match?**
*Decision made: Created a clean, professional look with indigo/slate palette suitable for an internal ops tool.*

**Q: What's the expected scale — 10 technicians and 100 jobs/month, or 10,000 technicians and 1M jobs?**
*Decision made: Assumed small-to-medium scale (10–100 technicians, thousands of jobs). Designed for this but noted production scaling considerations in the architecture doc.*

**Q: Should the platform be multi-tenant (serve multiple companies) or single-tenant?**
*Decision made: Single-tenant. One company, one database. Multi-tenancy would require row-level security or schema-per-tenant and adds significant complexity.*
