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
