import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { AuthService } from "../auth/auth.service";
import { ClinicsService } from "../clinics/clinics.service";
import { MembersService } from "../members/members.service";
import { PatientsService } from "../patients/patients.service";
import { AppointmentsService } from "../appointments/appointments.service";
import { UsersService } from "../users/users.service";

const PASSWORD = "ClinicDemo123!";

type SeedUser = {
  name: string;
  email: string;
  role?: "owner" | "admin" | "receptionist" | "practitioner";
};

async function registerOrLogin(
  auth: AuthService,
  users: UsersService,
  person: { name: string; email: string },
) {
  const existing = await users.findByEmail(person.email);
  if (existing) {
    return auth.login({ email: person.email, password: PASSWORD });
  }
  return auth.register({ name: person.name, email: person.email, password: PASSWORD });
}

async function seedClinic(
  name: string,
  staff: SeedUser[],
  patientNames: string[],
  services: {
    auth: AuthService;
    users: UsersService;
    clinics: ClinicsService;
    members: MembersService;
    patients: PatientsService;
    appointments: AppointmentsService;
  },
) {
  const owner = staff[0];
  const ownerTokens = await registerOrLogin(services.auth, services.users, owner);
  const ownerUser = await services.users.findByEmail(owner.email);
  if (!ownerUser) {
    throw new Error("Owner was not created");
  }
  const existing = (await services.clinics.listForUser(ownerUser.id as string)).find(
    (clinic) => clinic.name === name,
  );
  const clinic = existing
    ? await services.clinics.get(existing.id)
    : await services.clinics.create(ownerUser.id as string, { name });
  const clinicId = clinic.id as string;

  const ids: Record<string, string> = { [owner.email]: ownerUser.id as string };

  for (const person of staff.slice(1)) {
    const tokens = await registerOrLogin(services.auth, services.users, person);
    const user = await services.users.findByEmail(person.email);
    if (!user) {
      throw new Error(`User ${person.email} was not created`);
    }
    ids[person.email] = user.id as string;
    const already = await services.members.findActive(clinicId, user.id as string);
    if (!already && person.role) {
      const invite = await services.members.invite(clinicId, ownerUser.id as string, {
        email: person.email,
        role: person.role,
      });
      await services.members.acceptInvite(invite.token, user.id as string, person.email);
    }
    void tokens;
  }

  const patients = [];
  const currentPatients = await services.patients.list(clinicId);
  for (const patientName of patientNames) {
    const found = currentPatients.find((patient) => patient.name === patientName);
    if (found) {
      patients.push(found);
    } else {
      patients.push(
        await services.patients.create(clinicId, ownerUser.id as string, {
          name: patientName,
        }),
      );
    }
  }

  const practitioner = staff.find((person) => person.role === "practitioner");
  if (practitioner && patients.length >= 2) {
    const existingAppointments = await services.appointments.list(
      clinicId,
      { includeCancelled: false },
      { sub: ownerUser.id as string, role: "owner" },
    );
    if (existingAppointments.length === 0) {
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      const start1 = new Date(day);
      start1.setUTCHours(14, 0, 0, 0);
      const end1 = new Date(day);
      end1.setUTCHours(14, 30, 0, 0);
      const start2 = new Date(day);
      start2.setUTCHours(15, 0, 0, 0);
      const end2 = new Date(day);
      end2.setUTCHours(15, 30, 0, 0);
      await services.appointments.create(clinicId, ownerUser.id as string, {
        patientId: patients[0].id as string,
        practitionerId: ids[practitioner.email],
        startsAt: start1.toISOString(),
        endsAt: end1.toISOString(),
      });
      await services.appointments.create(clinicId, ownerUser.id as string, {
        patientId: patients[1].id as string,
        practitionerId: ids[practitioner.email],
        startsAt: start2.toISOString(),
        endsAt: end2.toISOString(),
      });
    }
  }

  return { clinicId, ownerTokens };
}

async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });
  const services = {
    auth: app.get(AuthService),
    users: app.get(UsersService),
    clinics: app.get(ClinicsService),
    members: app.get(MembersService),
    patients: app.get(PatientsService),
    appointments: app.get(AppointmentsService),
  };

  await seedClinic(
    "Harbor Family Clinic",
    [
      { name: "Maya Chen", email: "maya.chen@harbor-family.example" },
      { name: "Jordan Blake", email: "jordan.blake@harbor-family.example", role: "admin" },
      { name: "Sam Rivera", email: "sam.rivera@harbor-family.example", role: "receptionist" },
      { name: "Alex Kim", email: "alex.kim@harbor-family.example", role: "practitioner" },
    ],
    ["Nina Patel", "Owen Brooks"],
    services,
  );

  await seedClinic(
    "Cedar Dental Studio",
    [
      { name: "Priya Shah", email: "priya.shah@cedar-dental.example" },
      { name: "Luis Ortega", email: "luis.ortega@cedar-dental.example", role: "receptionist" },
      { name: "Elena Vos", email: "elena.vos@cedar-dental.example", role: "practitioner" },
    ],
    ["Chris Nolan", "Amira Haddad"],
    services,
  );

  console.log("Seed complete.");
  console.log("All demo accounts use password: ClinicDemo123!");
  console.log("Harbor Family Clinic owner: maya.chen@harbor-family.example");
  console.log("Harbor Family Clinic receptionist: sam.rivera@harbor-family.example");
  console.log("Cedar Dental Studio owner: priya.shah@cedar-dental.example");

  await app.close();
}

run().catch(async (error) => {
  console.error(error);
  process.exitCode = 1;
});
