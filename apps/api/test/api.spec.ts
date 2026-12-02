import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { loginUser, registerUser, startTestApp, stopTestApp } from "./helpers";

describe("auth", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  it("registers, logs in, and rotates the refresh token", async () => {
    const http = app.getHttpServer();
    const first = await registerUser(app, "Jordan Blake", "jordan.blake@auth-test.example");
    expect(first.accessToken).toBeDefined();
    expect(first.refreshToken).toBeDefined();

    const login = await loginUser(app, "jordan.blake@auth-test.example");
    expect(login.accessToken).toBeDefined();

    await request(http)
      .post("/auth/login")
      .send({ email: "jordan.blake@auth-test.example", password: "wrong-pass" })
      .expect(401);

    const rotated = await request(http)
      .post("/auth/refresh")
      .send({ refreshToken: first.refreshToken })
      .expect(201);
    expect(rotated.body.accessToken).toBeDefined();
    expect(rotated.body.refreshToken).not.toEqual(first.refreshToken);

    await request(http)
      .post("/auth/refresh")
      .send({ refreshToken: first.refreshToken })
      .expect(401);

    await request(http)
      .post("/auth/logout")
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(201);

    await request(http)
      .post("/auth/refresh")
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(401);
  });
});
