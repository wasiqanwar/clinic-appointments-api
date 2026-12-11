# clinic-appointments-api

Multi-tenant NestJS API and small Next.js app for clinic appointments, with JWT auth, RBAC, tenant isolation, and Socket.IO live updates.

Built by [Wasiq Anwar](https://wasiq-anwar.vercel.app). [LinkedIn](https://www.linkedin.com/in/wasiq-anwar).

## Disclaimer

This is a personal demo, written from scratch, for fictional clinics and patients. It is not client work. It is not a medical product and is not for real patient data.

## Problem

A clinic scheduling API that serves more than one clinic has to keep patient records, appointments, and live board events inside the clinic that owns them. The staff roles are small, but they are not the same. An owner can remove a clinic, an admin can manage staff, a receptionist can book and cancel, and a practitioner can move their own appointments through the visit statuses. Booking also has to refuse two overlapping appointments for the same practitioner.

## Architecture

```mermaid
flowchart LR
  Web[Next.js web app] -->|HTTP| API[NestJS API]
  Web -->|Socket.IO| API
  API --> Auth[JWT auth]
  Auth --> Guard[Clinic guard and role permissions]
  Guard --> Mongo[(MongoDB)]
  API --> Redis[(Redis)]
  Redis --- Limits[Rate limits]
  Redis --- Adapter[Socket.IO Redis adapter]
```

An appointment status change writes the appointment, writes an audit row, and notifies the clinic room so the board can refresh.

```mermaid
sequenceDiagram
  participant Web as Next.js board
  participant API as NestJS API
  participant Mongo as MongoDB
  participant Room as Clinic socket room
  Web->>API: PATCH /appointments/:id
  API->>Mongo: Update appointment status
  API->>Mongo: Write audit row
  API->>Room: Emit appointment.updated
  Room-->>Web: Clinic room event
  Web->>Web: Refresh today's board
```

## How to run

You need Docker, or Node.js 24.9+ with MongoDB and Redis.

```bash
cp .env.example .env
docker compose up --build
```

- Web app: `http://localhost:3001`
- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`
- Health: `http://localhost:3000/health`

From the host, once MongoDB and Redis are up:

```bash
npm run seed
npm run demo
npm test
```

`npm run seed` creates two fictional clinics, Harbor Family Clinic and Cedar Dental Studio, with mixed staff roles, patients, and same-day appointments. All demo accounts use the password `ClinicDemo123!`.

- Harbor Family Clinic owner: `maya.chen@harbor-family.example`
- Harbor Family Clinic receptionist: `sam.rivera@harbor-family.example`
- Cedar Dental Studio owner: `priya.shah@cedar-dental.example`

`npm run demo` registers a user, creates a clinic, issues a clinic-scoped token, and lists patients.

To watch the board update live, sign in on the web app as the Harbor receptionist and open Today's board. Book an appointment or change a status on the board, or on the appointments page, and the board updates over Socket.IO.

## API

Clinic routes need a clinic-scoped access token from `POST /auth/clinic/:clinicId`. A token for one clinic cannot read another clinic's records. A record from another clinic returns `404`.

| Method | Path | Who can call it |
| --- | --- | --- |
| GET | /health | Public |
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| POST | /auth/refresh | Public |
| POST | /auth/logout | Public |
| POST | /auth/clinic/:clinicId | Signed-in user |
| POST | /clinics | Signed-in user |
| GET | /clinics | Signed-in user |
| GET | /clinics/:id | Owner, admin, receptionist, practitioner |
| PATCH | /clinics/:id | Owner, admin |
| DELETE | /clinics/:id | Owner |
| GET | /members | Owner, admin, receptionist, practitioner |
| POST | /members/invites | Owner, admin |
| POST | /invites/:token/accept | Signed-in user |
| PATCH | /members/:userId | Owner, admin |
| DELETE | /members/:userId | Owner, admin |
| POST | /patients | Owner, admin, receptionist |
| GET | /patients | Owner, admin, receptionist, practitioner |
| GET | /patients/:id | Owner, admin, receptionist, practitioner |
| PATCH | /patients/:id | Owner, admin, receptionist |
| DELETE | /patients/:id | Owner, admin, receptionist |
| POST | /appointments | Owner, admin, receptionist |
| GET | /appointments | Owner, admin, receptionist, practitioner (own appointments only) |
| GET | /appointments/:id | Owner, admin, receptionist, practitioner (own appointments only) |
| PATCH | /appointments/:id | Owner, admin, receptionist, practitioner (practitioners can change status only, not reschedule) |
| DELETE | /appointments/:id | Owner, admin, receptionist |
| GET | /audit-logs | Owner, admin |

### Roles

- **owner**: every permission, including deleting the clinic.
- **admin**: every permission except deleting the clinic.
- **receptionist**: reads the clinic and staff, manages patients, and books, reschedules, updates status, and cancels appointments.
- **practitioner**: reads the clinic, staff, and patients, and changes the status of their own appointments. They cannot reschedule or cancel.

## Appointment status

```mermaid
stateDiagram-v2
  [*] --> scheduled
  scheduled --> checked_in
  scheduled --> cancelled
  scheduled --> no_show
  checked_in --> in_progress
  checked_in --> cancelled
  checked_in --> no_show
  in_progress --> completed
  in_progress --> no_show
  completed --> [*]
  cancelled --> [*]
  no_show --> [*]
```

## Web pages

| Path | Page |
| --- | --- |
| /login | Sign in |
| /register | Create an account |
| /clinics | Pick a clinic |
| /board | Today's board, updated over Socket.IO |
| /appointments | Appointment list, booking, and status actions |
| /staff | Staff and invites, for admins and owners |
| /invite | Accept an invite |

`/` redirects to `/board`.

## Design decisions

- **One repo, two apps.** The API and the web app live in one npm workspaces monorepo (`apps/api` and `apps/web`), so a change to a route and the page that calls it can ship in one commit. There is no shared package in v1.
- **The clinic id comes from the token.** After sign in, `POST /auth/clinic/:clinicId` checks membership and issues a token that carries the clinic id and role. Clinic routes read the clinic from that token, never from the URL or body, so a caller cannot ask for another clinic's data by changing an id.
- **Cross-tenant misses are `404`.** A record that belongs to another clinic looks the same as a record that does not exist, so the API does not confirm that it exists.
- **A small role set.** Four roles (owner, admin, receptionist, practitioner) map to one permission list in code. That keeps the rules readable and easy to test, and the last owner of a clinic cannot be removed or demoted.
- **Redis for limits, refresh tokens, and sockets.** Redis holds the rate limit counters and the rotating refresh tokens, and it backs the Socket.IO adapter so clinic rooms work across more than one API instance.
- **Invites return a token.** There is no email service in v1. The invite response includes a token, the staff page shows it so it can be copied, and the accept invite page submits it.
- **A small frontend.** The web app covers sign in, the clinic picker, the live board, appointments, and staff. It has no audit screen, and the audit log is available through `GET /audit-logs`.
- **No payments.** This is in-clinic scheduling only. It has no online checkout, billing, or clinical notes.

## Testing

The API tests run with Jest, Supertest, and an in-memory MongoDB, and they need Redis (`TEST_REDIS_URL`). They cover:

- registration, login, and refresh token rotation
- clinics, so a user only sees clinics they belong to, and a token for one clinic is rejected on another
- RBAC for each role, and the last-owner rule
- patients and appointments isolated per clinic, overlapping bookings rejected, and illegal status changes rejected
- an audit row for a change, and the audit log hidden from receptionists
- a socket client in one clinic that does not receive events from another clinic
- the auth rate limit returning `429`
- a unit test for the status transitions

```bash
npm test
```

GitHub Actions runs lint, typecheck, and the API tests on pull requests and pushes to `main`, with a Redis service.

## What I would add next

- Email invites instead of a copied token
- An audit screen in the web app
- Filters and pagination on more list routes
- Rooms or recurring visits

## Deployment

The demo is not deployed yet. The repo has config for it:

- **API on Render.** `render.yaml` defines one Docker web service for the API with a `/health` check. It generates the two JWT secrets. You set `MONGODB_URI`, `REDIS_URL`, and `WEB_ORIGIN` yourself, because the blueprint does not create a database or a Redis instance.
- **Web on Vercel.** Import the repo with `apps/web` as the root directory. `apps/web/vercel.json` sets the Next.js framework. Set `NEXT_PUBLIC_API_URL` to the public API URL.
- **Wiring.** `WEB_ORIGIN` on the API must match the Vercel URL for CORS, and `NEXT_PUBLIC_API_URL` on the web app must match the Render URL.

## Stack

NestJS, TypeScript, MongoDB with Mongoose, Redis, Socket.IO, JWT, Swagger, Jest, Next.js, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Docker Compose, and GitHub Actions.

Licensed under the MIT License. See [LICENSE](LICENSE).
