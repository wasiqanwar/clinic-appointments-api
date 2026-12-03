import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";
import { softDeletePlugin } from "../common/plugins/soft-delete.plugin";

export type ClinicDocument = HydratedDocument<Clinic>;

@Schema({ timestamps: true })
export class Clinic {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true, lowercase: true })
  slug!: string;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  createdBy!: Types.ObjectId;
}

export const ClinicSchema = SchemaFactory.createForClass(Clinic);
ClinicSchema.plugin(softDeletePlugin);
ClinicSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
