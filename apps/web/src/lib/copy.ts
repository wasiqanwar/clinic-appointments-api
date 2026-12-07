import { AppointmentStatus, Role } from "./types";

export const roleLabel: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  receptionist: "Receptionist",
  practitioner: "Practitioner",
};

export const statusLabel: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  checked_in: "Checked in",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};
