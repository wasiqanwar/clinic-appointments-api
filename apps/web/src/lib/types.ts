export type Role = "owner" | "admin" | "receptionist" | "practitioner";

export type AppointmentStatus =
  | "scheduled"
  | "checked_in"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export type ClinicSummary = {
  id: string;
  name: string;
  slug: string;
  role: Role;
  status: string;
};

export type Member = {
  id: string;
  userId: string | null;
  email: string;
  role: Role;
  status: "active" | "invited";
  inviteExpiresAt: string | null;
};

export type Patient = {
  _id?: string;
  id?: string;
  name: string;
  email?: string;
  phone?: string;
};

export type Appointment = {
  _id?: string;
  id?: string;
  clinicId: string;
  patientId: string;
  practitionerId: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
};

export function entityId(doc: { _id?: string; id?: string }): string {
  return (doc.id ?? doc._id) as string;
}
