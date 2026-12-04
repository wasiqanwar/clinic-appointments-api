import { INestApplication } from "@nestjs/common";
import request from "supertest";
import {
  clinicIdOf,
  clinicToken,
  createClinic,
  inviteAndAccept,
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

describe("roles and staff", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  async function harborClinic() {
    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const maya = await registerUser(app, "Maya Chen", `maya.chen.${suffix}@harbor-family.example`);
    const harbor = await createClinic(app, maya.accessToken, `Harbor Family Clinic ${suffix}`);
    const harborId = clinicIdOf(harbor);
    const owner = await clinicToken(app, maya.accessToken, harborId);
    const person = (name: string, role: "admin" | "receptionist" | "practitioner") => ({
      name,
      email: `${name.toLowerCase().replace(" ", ".")}.${suffix}@harbor-family.example`,
      role,
    });
    return { suffix, harborId, owner: owner.accessToken, person };
  }

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("lets every role read the clinic and the staff list", async () => {
    const http = app.getHttpServer();
    const { harborId, owner, person } = await harborClinic();
    const receptionist = await inviteAndAccept(app, owner, harborId, person("Sam Rivera", "receptionist"));
    const practitioner = await inviteAndAccept(app, owner, harborId, person("Alex Kim", "practitioner"));

    for (const token of [owner, receptionist.clinicAccess, practitioner.clinicAccess]) {
      await request(http).get(`/clinics/${harborId}`).set(bearer(token)).expect(200);
      const staff = await request(http).get("/members").set(bearer(token)).expect(200);
      expect(staff.body).toHaveLength(3);
    }
  });

  it("keeps staff management away from receptionists and practitioners", async () => {
    const http = app.getHttpServer();
    const { harborId, owner, person } = await harborClinic();
    const receptionist = await inviteAndAccept(app, owner, harborId, person("Sam Rivera", "receptionist"));
    const practitioner = await inviteAndAccept(app, owner, harborId, person("Alex Kim", "practitioner"));

    for (const staff of [receptionist, practitioner]) {
      await request(http)
        .post("/members/invites")
        .set(bearer(staff.clinicAccess))
        .send({ email: "someone.new@harbor-family.example", role: "receptionist" })
        .expect(403);
      await request(http)
        .patch(`/members/${receptionist.userId}`)
        .set(bearer(staff.clinicAccess))
        .send({ role: "admin" })
        .expect(403);
      await request(http)
        .delete(`/members/${practitioner.userId}`)
        .set(bearer(staff.clinicAccess))
        .expect(403);
    }

    const staffList = await request(http).get("/members").set(bearer(owner)).expect(200);
    expect(staffList.body).toHaveLength(3);
  });

  it("lets an admin manage staff, and an owner do the same", async () => {
    const http = app.getHttpServer();
    const { harborId, owner, person } = await harborClinic();
    const admin = await inviteAndAccept(app, owner, harborId, person("Dana Ortiz", "admin"));
    const receptionist = await inviteAndAccept(app, owner, harborId, person("Sam Rivera", "receptionist"));

    const invite = await request(http)
      .post("/members/invites")
      .set(bearer(admin.clinicAccess))
      .send({ email: "lee.park@harbor-family.example", role: "practitioner" })
      .expect(201);
    expect(invite.body.status).toEqual("invited");
    expect(typeof invite.body.token).toEqual("string");

    const promoted = await request(http)
      .patch(`/members/${receptionist.userId}`)
      .set(bearer(admin.clinicAccess))
      .send({ role: "practitioner" })
      .expect(200);
    expect(promoted.body.role).toEqual("practitioner");

    await request(http)
      .delete(`/members/${receptionist.userId}`)
      .set(bearer(owner))
      .expect(200);
    const staffList = await request(http).get("/members").set(bearer(owner)).expect(200);
    const emails = staffList.body.map((member: { email: string }) => member.email);
    expect(emails).toContain("lee.park@harbor-family.example");
    expect(emails.some((email: string) => email.startsWith("sam.rivera."))).toBe(false);
  });

  it("rejects an invite for the wrong account, a reused token, and an owner invite", async () => {
    const http = app.getHttpServer();
    const { owner, suffix } = await harborClinic();
    const invitee = `jo.diaz.${suffix}@harbor-family.example`;
    const invite = await request(http)
      .post("/members/invites")
      .set(bearer(owner))
      .send({ email: invitee, role: "receptionist" })
      .expect(201);

    const stranger = await registerUser(app, "Pat Lowe", `pat.lowe.${suffix}@cedar-dental.example`);
    await request(http)
      .post(`/invites/${invite.body.token}/accept`)
      .set(bearer(stranger.accessToken))
      .expect(400);

    const joe = await registerUser(app, "Jo Diaz", invitee);
    await request(http)
      .post(`/invites/${invite.body.token}/accept`)
      .set(bearer(joe.accessToken))
      .expect(201);
    await request(http)
      .post(`/invites/${invite.body.token}/accept`)
      .set(bearer(joe.accessToken))
      .expect(404);

    await request(http)
      .post("/members/invites")
      .set(bearer(owner))
      .send({ email: `new.owner.${suffix}@harbor-family.example`, role: "owner" })
      .expect(400);
  });

  it("never leaves a clinic without an owner", async () => {
    const http = app.getHttpServer();
    const { harborId, owner, person } = await harborClinic();
    const staffList = await request(http).get("/members").set(bearer(owner)).expect(200);
    const ownerUserId = staffList.body[0].userId as string;

    await request(http)
      .patch(`/members/${ownerUserId}`)
      .set(bearer(owner))
      .send({ role: "admin" })
      .expect(400);
    await request(http).delete(`/members/${ownerUserId}`).set(bearer(owner)).expect(400);

    const admin = await inviteAndAccept(app, owner, harborId, person("Dana Ortiz", "admin"));
    await request(http)
      .patch(`/members/${admin.userId}`)
      .set(bearer(owner))
      .send({ role: "owner" })
      .expect(200);

    await request(http)
      .patch(`/members/${ownerUserId}`)
      .set(bearer(owner))
      .send({ role: "admin" })
      .expect(200);
    await request(http)
      .delete(`/members/${admin.userId}`)
      .set(bearer(admin.clinicAccess))
      .expect(400);
  });

  it("does not let one clinic's token manage another clinic's staff", async () => {
    const http = app.getHttpServer();
    const first = await harborClinic();
    const second = await harborClinic();
    const secondStaff = await request(http).get("/members").set(bearer(second.owner)).expect(200);
    const outsiderId = secondStaff.body[0].userId as string;

    await request(http)
      .patch(`/members/${outsiderId}`)
      .set(bearer(first.owner))
      .send({ role: "receptionist" })
      .expect(404);
    await request(http).delete(`/members/${outsiderId}`).set(bearer(first.owner)).expect(404);
  });
});
