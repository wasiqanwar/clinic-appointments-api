"use client";

import { useQuery } from "@tanstack/react-query";
import { AppointmentActions } from "@/components/appointment-actions";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useClinicSocket } from "@/hooks/use-clinic-socket";
import { api } from "@/lib/api";
import { statusLabel } from "@/lib/copy";
import { formatTime, utcDay } from "@/lib/datetime";
import { Appointment, entityId } from "@/lib/types";

const COLUMNS = ["scheduled", "checked_in", "in_progress", "completed"] as const;

export default function BoardPage() {
  const { clinic } = useAuth();
  const day = utcDay();
  useClinicSocket(clinic?.accessToken);
  const query = useQuery({
    queryKey: ["appointments", "board", day, clinic?.clinicId],
    enabled: Boolean(clinic),
    queryFn: () => api.appointments(clinic!.accessToken, { date: day }),
  });
  const items = query.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Today&apos;s board</h1>
        <p className="text-sm text-muted-foreground">
          UTC date {day}. New bookings and status changes appear here live.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => (
          <Card key={column}>
            <CardHeader>
              <CardTitle className="text-base">{statusLabel[column]}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.filter((item) => item.status === column).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing here yet.</p>
              ) : (
                items
                  .filter((item) => item.status === column)
                  .map((item) => (
                    <BoardCard key={entityId(item)} appointment={item} />
                  ))
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function BoardCard({ appointment }: { appointment: Appointment }) {
  const { clinic } = useAuth();
  if (!clinic) {
    return null;
  }
  return (
    <div className="rounded-md border p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {formatTime(appointment.startsAt)} to {formatTime(appointment.endsAt)}
        </p>
        <Badge variant="secondary">{statusLabel[appointment.status]}</Badge>
      </div>
      <AppointmentActions
        appointment={appointment}
        role={clinic.role}
        token={clinic.accessToken}
      />
    </div>
  );
}
