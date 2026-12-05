import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export const APPOINTMENT_STATUSES = [
  "scheduled",
  "checked_in",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const TERMINAL_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  "completed",
  "cancelled",
  "no_show",
];

export type AppointmentDocument = HydratedDocument<Appointment>;

@Schema({ timestamps: true })
export class Appointment {
  @Prop({ type: Types.ObjectId, ref: "Clinic", required: true })
  clinicId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "Patient", required: true })
  patientId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  practitionerId!: Types.ObjectId;

  @Prop({ type: Date, required: true })
  startsAt!: Date;

  @Prop({ type: Date, required: true })
  endsAt!: Date;

  @Prop({ type: String, enum: APPOINTMENT_STATUSES, required: true, default: "scheduled" })
  status!: AppointmentStatus;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  createdBy!: Types.ObjectId;
}

export const AppointmentSchema = SchemaFactory.createForClass(Appointment);
AppointmentSchema.index({ clinicId: 1, practitionerId: 1, startsAt: 1 });
AppointmentSchema.index({ clinicId: 1, startsAt: 1 });
