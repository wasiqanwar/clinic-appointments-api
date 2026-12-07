"use client";

import { toast } from "sonner";
import { canBook } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { nextStatus, statusActionLabel } from "@/lib/datetime";
import { Appointment, Role, entityId } from "@/lib/types";

export function AppointmentActions({
  appointment,
  role,
  token,
  onChanged,
}: {
  appointment: Appointment;
  role: Role;
  token: string;
  onChanged?: () => void;
}) {
  const next = nextStatus(appointment.status);
  const label = next ? statusActionLabel(appointment.status) : null;

  async function updateStatus(status: string) {
    try {
      await api.updateAppointment(token, entityId(appointment), { status });
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not update appointment");
    }
  }

  async function cancel() {
    try {
      await api.cancelAppointment(token, entityId(appointment));
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not cancel appointment");
    }
  }

  const canAdvance = Boolean(next && (canBook(role) || role === "practitioner"));
  const canCancel = canBook(role) && appointment.status !== "cancelled" && appointment.status !== "completed" && appointment.status !== "no_show";

  if (!canAdvance && !canCancel) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canAdvance && next && label ? (
        <Button size="sm" onClick={() => void updateStatus(next)}>
          {label}
        </Button>
      ) : null}
      {canCancel ? (
        <Button size="sm" variant="outline" onClick={() => void cancel()}>
          Cancel
        </Button>
      ) : null}
      {canBook(role) && appointment.status === "scheduled" ? (
        <Button size="sm" variant="ghost" onClick={() => void updateStatus("no_show")}>
          No show
        </Button>
      ) : null}
    </div>
  );
}
