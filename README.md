# clinic-appointments-api

Multi-tenant NestJS API and small Next.js app for clinic appointments, with JWT auth, RBAC, tenant isolation, and Socket.IO live updates.

Built by [Wasiq Anwar](https://wasiq-anwar.vercel.app). [LinkedIn](https://www.linkedin.com/in/wasiq-anwar).

## Disclaimer

This is a personal demo, written from scratch, for fictional clinics and patients. It is not client work. It is not a medical product and is not for real patient data.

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

```bash
npm test
npm run seed
```

Demo accounts (after seed) use the password `ClinicDemo123!`. Harbor Family Clinic receptionist: `sam.rivera@harbor-family.example`. Cedar Dental Studio owner: `priya.shah@cedar-dental.example`.
