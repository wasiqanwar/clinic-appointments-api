# clinic-appointments-api

Multi-tenant NestJS API for clinic appointments.

Built by [Wasiq Anwar](https://wasiq-anwar.vercel.app). [LinkedIn](https://www.linkedin.com/in/wasiq-anwar).

## Disclaimer

This is a personal demo, written from scratch, for fictional clinics and patients. It is not client work. It is not a medical product and is not for real patient data.

## How to run

You need Docker, or Node.js 24.9+ with MongoDB and Redis.

```bash
cp .env.example .env
docker compose up --build
```

- API: `http://localhost:3000`
- Health: `http://localhost:3000/health`
- Swagger: `http://localhost:3000/docs`
