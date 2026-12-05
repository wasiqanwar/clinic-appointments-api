import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { io, Socket } from "socket.io-client";
import {
  clinicIdOf,
  clinicToken,
  createClinic,
  inviteAndAccept,
  registerUser,
  startTestApp,
  stopTestApp,
} from "./helpers";

describe("clinic appointments API", () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication["getHttpServer"]>;

  beforeAll(async () => {
    app = await startTestApp();
    await app.listen(0);
    http = app.getHttpServer();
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
    const mayaClinic = await clinicToken(app, maya.accessToken, harborId);
    const priyaClinic = await clinicToken(app, priya.accessToken, cedarId);
    return { maya, priya, harborId, cedarId, mayaClinic, priyaClinic };
  }

  it("registers, logs in, and rotates the refresh token", async () => {
    const first = await registerUser(app, "Jordan Blake", "jordan.blake@auth-test.example");
    const login = await request(http)
      .post("/auth/login")
      .send({ email: "jordan.blake@auth-test.example", password: "Password123!" })
      .expect(201);
    expect(login.body.accessToken).toBeDefined();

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

  it("lists only clinics the user belongs to", async () => {
    const { maya, harborId, cedarId } = await harborAndCedar();
    const list = await request(http)
      .get("/clinics")
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(200);
    const ids = list.body.map((clinic: { id: string }) => clinic.id);
    expect(ids).toContain(harborId);
    expect(ids).not.toContain(cedarId);
  });

  it("rejects a user token on clinic-scoped routes and a wrong clinic token", async () => {
    const { maya, mayaClinic, cedarId } = await harborAndCedar();
    await request(http)
      .get("/patients")
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(401);

    await request(http)
      .get("/patients")
      .expect(401);

    await request(http)
      .post(`/auth/clinic/${cedarId}`)
      .set("Authorization", `Bearer ${maya.accessToken}`)
      .expect(401);
    void mayaClinic;
  });

  it("enforces RBAC and the last-owner rule", async () => {
    const { maya, mayaClinic, harborId } = await harborAndCedar();
    const receptionist = await inviteAndAccept(app, mayaClinic.accessToken, maya.accessToken, {
      name: "Sam Rivera",
      email: `sam.rivera.${Date.now()}@harbor-family.example`,
      role: "receptionist",
    });
    const practitioner = await inviteAndAccept(app, mayaClinic.accessToken, maya.accessToken, {
      name: "Alex Kim",
      email: `alex.kim.${Date.now()}@harbor-family.example`,
      role: "practitioner",
    });

    await request(http)
      .post("/members/invites")
      .set("Authorization", `Bearer ${receptionist.clinicAccess}`)
      .send({ email: "other@harbor-family.example", role: "admin" })
      .expect(403);

    await request(http)
      .get("/audit-logs")
      .set("Authorization", `Bearer ${receptionist.clinicAccess}`)
      .expect(403);

    const patient = await request(http)
      .post("/patients")
      .set("Authorization", `Bearer ${receptionist.clinicAccess}`)
      .send({ name: "Nina Patel" })
      .expect(201);

    const startsAt = new Date("2026-12-01T14:00:00.000Z");
    const endsAt = new Date("2026-12-01T14:30:00.000Z");
    const practitionerUser = await request(http)
      .get("/members")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    const practitionerId = practitionerUser.body.find(
      (member: { email: string; userId: string }) => member.email.startsWith("alex.kim."),
    ).userId as string;

    await request(http)
      .post("/appointments")
      .set("Authorization", `Bearer ${practitioner.clinicAccess}`)
      .send({
        patientId: clinicIdOf(patient.body),
        practitionerId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })
      .expect(403);

    const booked = await request(http)
      .post("/appointments")
      .set("Authorization", `Bearer ${receptionist.clinicAccess}`)
      .send({
        patientId: clinicIdOf(patient.body),
        practitionerId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })
      .expect(201);

    await request(http)
      .patch(`/appointments/${clinicIdOf(booked.body)}`)
      .set("Authorization", `Bearer ${practitioner.clinicAccess}`)
      .send({
        startsAt: "2026-12-01T16:00:00.000Z",
        endsAt: "2026-12-01T16:30:00.000Z",
      })
      .expect(403);

    await request(http)
      .delete(`/members/${mayaClinic.clinicId}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(404);

    const members = await request(http)
      .get("/members")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    const owner = members.body.find((member: { role: string }) => member.role === "owner");
    await request(http)
      .delete(`/members/${owner.userId}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(400);
    void harborId;
  });

  it("keeps patients and appointments isolated and rejects overlaps and illegal transitions", async () => {
    const { mayaClinic, priyaClinic } = await harborAndCedar();
    const staffHarbor = await inviteAndAccept(app, mayaClinic.accessToken, "", {
      name: "Alex Kim",
      email: `alex.iso.${Date.now()}@harbor-family.example`,
      role: "practitioner",
    });
    void staffHarbor;
    const harborMembers = await request(http)
      .get("/members")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    const practitionerId = harborMembers.body.find(
      (member: { role: string }) => member.role === "practitioner",
    ).userId as string;

    const nina = await request(http)
      .post("/patients")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({ name: "Nina Patel" })
      .expect(201);
    const chris = await request(http)
      .post("/patients")
      .set("Authorization", `Bearer ${priyaClinic.accessToken}`)
      .send({ name: "Chris Nolan" })
      .expect(201);

    await request(http)
      .get(`/patients/${clinicIdOf(chris.body)}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(404);

    const first = await request(http)
      .post("/appointments")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({
        patientId: clinicIdOf(nina.body),
        practitionerId,
        startsAt: "2026-12-02T14:00:00.000Z",
        endsAt: "2026-12-02T14:30:00.000Z",
      })
      .expect(201);

    await request(http)
      .post("/appointments")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({
        patientId: clinicIdOf(nina.body),
        practitionerId,
        startsAt: "2026-12-02T14:15:00.000Z",
        endsAt: "2026-12-02T14:45:00.000Z",
      })
      .expect(400);

    await request(http)
      .get(`/appointments/${clinicIdOf(first.body)}`)
      .set("Authorization", `Bearer ${priyaClinic.accessToken}`)
      .expect(404);

    await request(http)
      .patch(`/appointments/${clinicIdOf(first.body)}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({ status: "completed" })
      .expect(400);

    await request(http)
      .patch(`/appointments/${clinicIdOf(first.body)}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({ status: "checked_in" })
      .expect(200);

    const cancelled = await request(http)
      .delete(`/appointments/${clinicIdOf(first.body)}`)
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    expect(cancelled.body.status).toBe("cancelled");

    const list = await request(http)
      .get("/appointments")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    expect(list.body.find((item: { _id?: string; id?: string }) => clinicIdOf(item) === clinicIdOf(first.body))).toBeUndefined();

    const withCancelled = await request(http)
      .get("/appointments?includeCancelled=true")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    expect(
      withCancelled.body.find((item: { _id?: string; id?: string }) => clinicIdOf(item) === clinicIdOf(first.body)),
    ).toBeDefined();
  });

  it("writes an audit row for a mutation and hides the log from receptionists", async () => {
    const { maya, mayaClinic } = await harborAndCedar();
    await request(http)
      .post("/patients")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({ name: "Owen Brooks" })
      .expect(201);
    const logs = await request(http)
      .get("/audit-logs")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    expect(logs.body.items.some((item: { action: string }) => item.action === "patient.created")).toBe(true);

    const receptionist = await inviteAndAccept(app, mayaClinic.accessToken, maya.accessToken, {
      name: "Sam Rivera",
      email: `sam.audit.${Date.now()}@harbor-family.example`,
      role: "receptionist",
    });
    await request(http)
      .get("/audit-logs")
      .set("Authorization", `Bearer ${receptionist.clinicAccess}`)
      .expect(403);
  });

  it("does not leak socket events across clinics", async () => {
    const { mayaClinic, priyaClinic } = await harborAndCedar();
    const practitioner = await inviteAndAccept(app, mayaClinic.accessToken, "", {
      name: "Alex Kim",
      email: `alex.sock.${Date.now()}@harbor-family.example`,
      role: "practitioner",
    });
    void practitioner;
    const harborMembers = await request(http)
      .get("/members")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .expect(200);
    const practitionerId = harborMembers.body.find(
      (member: { role: string }) => member.role === "practitioner",
    ).userId as string;
    const nina = await request(http)
      .post("/patients")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({ name: "Nina Patel" })
      .expect(201);

    const address = app.getHttpServer().address();
    const port = typeof address === "object" && address ? address.port : 0;
    const url = `http://127.0.0.1:${port}`;

    const harborEvents: unknown[] = [];
    const cedarEvents: unknown[] = [];

    const harborSocket = await connectSocket(url, mayaClinic.accessToken, harborEvents);
    const cedarSocket = await connectSocket(url, priyaClinic.accessToken, cedarEvents);

    await request(http)
      .post("/appointments")
      .set("Authorization", `Bearer ${mayaClinic.accessToken}`)
      .send({
        patientId: clinicIdOf(nina.body),
        practitionerId,
        startsAt: "2026-12-03T14:00:00.000Z",
        endsAt: "2026-12-03T14:30:00.000Z",
      })
      .expect(201);

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(harborEvents.length).toBeGreaterThan(0);
    expect(cedarEvents.length).toBe(0);
    harborSocket.disconnect();
    cedarSocket.disconnect();
  });
});

function connectSocket(
  url: string,
  token: string,
  bucket: unknown[],
): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(url, {
      auth: { token },
      transports: ["websocket"],
      forceNew: true,
    });
    socket.on("appointment.created", (payload) => bucket.push(payload));
    socket.on("appointment.updated", (payload) => bucket.push(payload));
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", (error) => reject(error));
    setTimeout(() => reject(new Error("socket connect timeout")), 5000);
  });
}
