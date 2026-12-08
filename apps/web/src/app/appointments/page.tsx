"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AppointmentActions } from "@/components/appointment-actions";
import { canBook, useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useClinicSocket } from "@/hooks/use-clinic-socket";
import { api, ApiError } from "@/lib/api";
import { statusLabel } from "@/lib/copy";
import { formatTime, utcDay } from "@/lib/datetime";
import { entityId } from "@/lib/types";

type CreateForm = {
  patientId: string;
  newPatientName: string;
  practitionerId: string;
  startsAt: string;
  endsAt: string;
};

export default function AppointmentsPage() {
  const { clinic } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(utcDay());
  const [patientMode, setPatientMode] = useState<"existing" | "new">("existing");
  useClinicSocket(clinic?.accessToken);

  const appointments = useQuery({
    queryKey: ["appointments", day, clinic?.clinicId],
    enabled: Boolean(clinic),
    queryFn: () => api.appointments(clinic!.accessToken, { date: day }),
  });
  const patients = useQuery({
    queryKey: ["patients", clinic?.clinicId],
    enabled: Boolean(clinic),
    queryFn: () => api.patients(clinic!.accessToken),
  });
  const members = useQuery({
    queryKey: ["members", clinic?.clinicId],
    enabled: Boolean(clinic),
    queryFn: () => api.members(clinic!.accessToken),
  });
  const practitioners = (members.data ?? []).filter((member) => member.role === "practitioner" && member.status === "active" && member.userId);

  const form = useForm<CreateForm>({
    defaultValues: { patientId: "", newPatientName: "", practitionerId: "", startsAt: "", endsAt: "" },
  });

  async function onCreate(values: CreateForm) {
    if (!clinic) {
      return;
    }
    try {
      let patientId = values.patientId;
      if (patientMode === "new") {
        const patient = await api.createPatient(clinic.accessToken, { name: values.newPatientName });
        patientId = entityId(patient);
      }
      await api.createAppointment(clinic.accessToken, {
        patientId,
        practitionerId: values.practitionerId,
        startsAt: new Date(values.startsAt).toISOString(),
        endsAt: new Date(values.endsAt).toISOString(),
      });
      toast.success("Appointment booked");
      setOpen(false);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not book appointment");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Appointments</h1>
          <p className="text-sm text-muted-foreground">Filter by UTC date, book a visit, or update status.</p>
        </div>
        <div className="flex items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="day">Date (UTC)</Label>
            <Input id="day" type="date" value={day} onChange={(event) => setDay(event.target.value)} />
          </div>
          {clinic && canBook(clinic.role) ? (
            <Dialog open={open} onOpenChange={setOpen}>
              <Button onClick={() => setOpen(true)}>New appointment</Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Book appointment</DialogTitle>
                </DialogHeader>
                <form className="space-y-4" onSubmit={form.handleSubmit(onCreate)}>
                  <div className="space-y-2">
                    <Label>Patient</Label>
                    <Select
                      value={patientMode}
                      onValueChange={(value) => setPatientMode(value as "existing" | "new")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="existing">Existing patient</SelectItem>
                        <SelectItem value="new">New patient</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {patientMode === "existing" ? (
                    <div className="space-y-2">
                      <Label>Choose patient</Label>
                      <Select onValueChange={(value) => form.setValue("patientId", String(value))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a patient" />
                        </SelectTrigger>
                        <SelectContent>
                          {(patients.data ?? []).map((patient) => (
                            <SelectItem key={entityId(patient)} value={entityId(patient)}>
                              {patient.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label htmlFor="newPatientName">New patient name</Label>
                      <Input id="newPatientName" {...form.register("newPatientName", { required: true })} />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Practitioner</Label>
                    <Select onValueChange={(value) => form.setValue("practitionerId", String(value), { shouldValidate: true })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a practitioner" />
                      </SelectTrigger>
                      <SelectContent>
                        {practitioners.map((member) => (
                          <SelectItem key={member.userId!} value={member.userId!}>
                            {member.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="startsAt">Start</Label>
                    <Input id="startsAt" type="datetime-local" {...form.register("startsAt", { required: true })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endsAt">End</Label>
                    <Input id="endsAt" type="datetime-local" {...form.register("endsAt", { required: true })} />
                  </div>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    Book
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>List</CardTitle>
        </CardHeader>
        <CardContent>
          {(appointments.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments on this day.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time (UTC)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(appointments.data ?? []).map((appointment) => (
                  <TableRow key={entityId(appointment)}>
                    <TableCell>
                      {formatTime(appointment.startsAt)} to {formatTime(appointment.endsAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{statusLabel[appointment.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      {clinic ? (
                        <AppointmentActions
                          appointment={appointment}
                          role={clinic.role}
                          token={clinic.accessToken}
                          onChanged={() => void queryClient.invalidateQueries({ queryKey: ["appointments"] })}
                        />
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
