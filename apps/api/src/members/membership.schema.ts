import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";
import { Role, ROLES } from "../common/roles";

export type MembershipDocument = HydratedDocument<Membership>;
export const MEMBERSHIP_STATUSES = ["active"] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

@Schema({ timestamps: true })
export class Membership {
  @Prop({ type: Types.ObjectId, ref: "Clinic", required: true, index: true })
  clinicId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "User", required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ type: String, enum: ROLES, required: true })
  role!: Role;

  @Prop({ type: String, enum: MEMBERSHIP_STATUSES, required: true })
  status!: MembershipStatus;
}

export const MembershipSchema = SchemaFactory.createForClass(Membership);
MembershipSchema.index({ clinicId: 1, email: 1 }, { unique: true });
MembershipSchema.index({ clinicId: 1, userId: 1 }, { unique: true });
