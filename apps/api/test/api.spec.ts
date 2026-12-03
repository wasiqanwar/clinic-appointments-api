import { INestApplication } from "@nestjs/common";
import request from "supertest";
import {
  clinicIdOf,
  clinicToken,
  createClinic,
  loginUser,
  registerUser,
  startTestApp,
  stopTestApp,
} from "./helpers";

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

describe("clinics", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  async function harborAndCedar() {
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const maya = await registerUser(app, "Maya Chen", `maya.chen.${suffix}@harbor-family.example`);
    const priya = await registerUser(app, "Priya Shah", `priya.shah.${suffix}@cedar-dental.example`);
    const harbor = await createClinic(app, maya.accessToken, `Harbor Family Clinic ${suffix}`);
    const cedar = await createClinic(app, priya.accessToken, `Cedar Dental Studio ${suffix}`);
    const harborId = clinicIdOf(harbor);
    const cedarId = clinicIdOf(cedar);
    return { maya, priya, harborId, cedarId };
  }

  it("lists only clinics the user belongs to", async () => {
    const http = app.getHttpServer();
    const { maya, harborId, cedarId } = await harborAndCedar();
    const list = await request(http)
      .get("/clinics")
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(200);
    const ids = list.body.map((clinic: { id: string }) => clinic.id);
    expect(ids).toContain(harborId);
    expect(ids).not.toContain(cedarId);
  });

  it("issues a clinic token only for a clinic the user belongs to", async () => {
    const http = app.getHttpServer();
    const { maya, harborId, cedarId } = await harborAndCedar();
    const scoped = await clinicToken(app, maya.accessToken, harborId);
    expect(scoped.accessToken).toBeDefined();
    expect(scoped.clinicId).toEqual(harborId);
    expect(scoped.role).toEqual("owner");

    await request(http)
      .post(`/auth/clinic/${cedarId}`)
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(401);
  });

  it("rejects a user token and a wrong clinic token on a clinic-scoped route", async () => {
    const http = app.getHttpServer();
    const { maya, priya, harborId, cedarId } = await harborAndCedar();
    const mayaClinic = await clinicToken(app, maya.accessToken, harborId);
    const priyaClinic = await clinicToken(app, priya.accessToken, cedarId);

    await request(http)
      .get(`/clinics/${harborId}`)
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(401);

    const own = await request(http)
      .get(`/clinics/${harborId}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    expect(clinicIdOf(own.body)).toEqual(harborId);

    await request(http)
      .get(`/clinics/${harborId}`)
      .set("Authorization", `Bearer ${priyaClinic.accessToken}`)
      .expect(404);
  });
});
