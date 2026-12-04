import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { AuditLog, AuditLogDocument } from "./audit-log.schema";

type WriteAuditInput = {
  clinicId: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLog.name)
    private readonly logs: Model<AuditLogDocument>,
  ) {}

  async write(input: WriteAuditInput): Promise<void> {
    await this.logs.create({
      clinicId: new Types.ObjectId(input.clinicId),
      actorId: new Types.ObjectId(input.actorId),
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadata: input.metadata ?? {},
    });
  }

  async list(clinicId: string, page = 1, limit = 20) {
    const safePage = Math.max(page, 1);
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const filter = { clinicId: new Types.ObjectId(clinicId) };
    const [items, total] = await Promise.all([
      this.logs
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.logs.countDocuments(filter).exec(),
    ]);
    return { items, total, page: safePage, limit: safeLimit };
  }
}
