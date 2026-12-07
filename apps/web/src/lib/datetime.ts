export function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function formatTime(iso: string): string {
  return new Date(iso).toISOString().slice(11, 16);
}

export function nextStatus(status: string): string | null {
  if (status === "scheduled") return "checked_in";
  if (status === "checked_in") return "in_progress";
  if (status === "in_progress") return "completed";
  return null;
}

export function statusActionLabel(status: string): string | null {
  if (status === "scheduled") return "Check in";
  if (status === "checked_in") return "Start visit";
  if (status === "in_progress") return "Complete";
  return null;
}
