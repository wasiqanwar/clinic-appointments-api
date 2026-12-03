import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { MongoMemoryServer } from "mongodb-memory-server";
import Redis from "ioredis";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { Role } from "../src/common/roles";

let mongo: MongoMemoryServer;

export function applyTestEnv(overrides: Record<string, string> = {}): void {
  process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379/15";
  process.env.JWT_ACCESS_SECRET = "test-access-secret-32-chars-min";
  process.env.JWT_REFRESH_SECRET = "test-refresh-secret-32-chars-min";
  process.env.JWT_ACCESS_TTL = "15m";
  process.env.JWT_REFRESH_TTL = "7d";
  process.env.LOG_LEVEL = "silent";
  process.env.NODE_ENV = "test";
  Object.assign(process.env, overrides);
}

export async function startTestApp(
  overrides: Record<string, string> = {},
): Promise<INestApplication> {
  mongo = await MongoMemoryServer.create();
  applyTestEnv({ MONGODB_URI: mongo.getUri(), ...overrides });

  const redis = new Redis(process.env.REDIS_URL as string);
  await redis.flushdb();
  await redis.quit();

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

export async function stopTestApp(app: INestApplication): Promise<void> {
  try {
    await app.close();
  } catch {
    // Ignore shutdown errors from open Redis connections in tests.
  }
  if (mongo) {
    await mongo.stop();
  }
}

export type UserTokens = { accessToken: string; refreshToken: string };

export async function registerUser(
  app: INestApplication,
  name: string,
  email: string,
  password = "Password123!",
): Promise<UserTokens> {
  const response = await request(app.getHttpServer())
    .post("/auth/register")
    .send({ name, email, password })
    .expect(201);
  return response.body as UserTokens;
}

export async function loginUser(
  app: INestApplication,
  email: string,
  password = "Password123!",
): Promise<UserTokens> {
  const response = await request(app.getHttpServer())
    .post("/auth/login")
    .send({ email, password })
    .expect(201);
  return response.body as UserTokens;
}

export async function createClinic(
  app: INestApplication,
  accessToken: string,
  name: string,
) {
  const response = await request(app.getHttpServer())
    .post("/clinics")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({ name })
    .expect(201);
  return response.body as { _id?: string; id?: string; name: string };
}

export function clinicIdOf(clinic: { _id?: string | { toString(): string }; id?: string }): string {
  if (typeof clinic.id === "string" && clinic.id.length > 0) {
    return clinic.id;
  }
  if (typeof clinic._id === "string") {
    return clinic._id;
  }
  if (clinic._id) {
    return clinic._id.toString();
  }
  throw new Error("Document is missing an id");
}

export async function clinicToken(
  app: INestApplication,
  userAccessToken: string,
  clinicId: string,
): Promise<{ accessToken: string; role: Role; clinicId: string }> {
  const response = await request(app.getHttpServer())
    .post(`/auth/clinic/${clinicId}`)
    .set("Authorization", `Bearer ${userAccessToken}`)
    .expect(201);
  return response.body;
}
