import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";
import { softDeletePlugin } from "../common/plugins/soft-delete.plugin";

export type PatientDocument = HydratedDocument<Patient>;

@Schema({ timestamps: true })
export class Patient {
  @Prop({ type: Types.ObjectId, ref: "Clinic", required: true })
  clinicId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: false, lowercase: true, trim: true })
  email?: string;

  @Prop({ required: false, trim: true })
  phone?: string;

  @Prop({ type: Date, required: false })
  dateOfBirth?: Date;
}

export const PatientSchema = SchemaFactory.createForClass(Patient);
PatientSchema.plugin(softDeletePlugin);
PatientSchema.index({ clinicId: 1, deletedAt: 1, name: 1 });
