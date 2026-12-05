import { AppointmentStatus } from "./appointment.schema";

const ALLOWED: Record<AppointmentStatus, AppointmentStatus[]> = {
  scheduled: ["checked_in", "cancelled", "no_show"],
  checked_in: ["in_progress", "cancelled", "no_show"],
  in_progress: ["completed", "no_show"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function canTransition(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  return ALLOWED[from].includes(to);
}

export function isTerminal(status: AppointmentStatus): boolean {
  return ALLOWED[status].length === 0;
}
