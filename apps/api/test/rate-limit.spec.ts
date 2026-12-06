import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { startTestApp, stopTestApp } from "./helpers";

describe("auth rate limiting", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp({ AUTH_RATE_LIMIT: "3", ENABLE_AUTH_RATE_LIMIT: "true" });
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  it("returns 429 after crossing the auth limit", async () => {
    const http = app.getHttpServer();
    const email = "rate.limit@example.com";
    for (let i = 0; i < 8; i += 1) {
      await request(http)
        .post("/auth/login")
        .send({ email, password: "Password123!" });
    }
    await request(http)
      .post("/auth/login")
      .send({ email, password: "Password123!" })
      .expect(429);
  });
});
