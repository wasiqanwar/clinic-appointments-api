import {
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { Clinic, ClinicDocument } from "./clinic.schema";
import { MembersService } from "../members/members.service";
import { AuditService } from "../audit/audit.service";
import { CreateClinicDto } from "./dto/create-clinic.dto";
import { UpdateClinicDto } from "./dto/update-clinic.dto";

@Injectable()
export class ClinicsService {
  constructor(
    @InjectModel(Clinic.name) private readonly clinics: Model<ClinicDocument>,
    private readonly members: MembersService,
    private readonly audit: AuditService,
  ) {}

  async create(userId: string, dto: CreateClinicDto) {
    const slug = await this.uniqueSlug(dto.name);
    const clinic = await this.clinics.create({
      name: dto.name.trim(),
      slug,
      createdBy: new Types.ObjectId(userId),
    });
    await this.members.createOwner(clinic.id as string, userId);
    await this.audit.write({
      clinicId: clinic.id as string,
      actorId: userId,
      action: "clinic.created",
      resourceType: "clinic",
      resourceId: clinic.id as string,
      metadata: { name: clinic.name },
    });
    return clinic;
  }

  async listForUser(userId: string) {
    const memberships = await this.members.listByUser(userId);
    const clinicIds = memberships.map((membership) => membership.clinicId);
    if (clinicIds.length === 0) {
      return [];
    }
    const clinics = await this.clinics
      .find({ _id: { $in: clinicIds } })
      .sort({ name: 1 })
      .exec();
    return clinics.map((clinic) => {
      const membership = memberships.find(
        (item) => item.clinicId.toString() === clinic.id,
      );
      return {
        id: clinic.id as string,
        name: clinic.name,
        slug: clinic.slug,
        role: membership?.role,
        status: membership?.status,
      };
    });
  }

  async get(clinicId: string) {
    const clinic = await this.clinics.findById(clinicId).exec();
    if (!clinic) {
      throw new NotFoundException("Clinic not found");
    }
    return clinic;
  }

  async update(clinicId: string, actorId: string, dto: UpdateClinicDto) {
    const clinic = await this.get(clinicId);
    clinic.name = dto.name.trim();
    await clinic.save();
    await this.audit.write({
      clinicId,
      actorId,
      action: "clinic.updated",
      resourceType: "clinic",
      resourceId: clinicId,
      metadata: { name: clinic.name },
    });
    return clinic;
  }

  async softDelete(clinicId: string, actorId: string): Promise<void> {
    const clinic = await this.get(clinicId);
    clinic.set("deletedAt", new Date());
    await clinic.save();
    await this.audit.write({
      clinicId,
      actorId,
      action: "clinic.deleted",
      resourceType: "clinic",
      resourceId: clinicId,
    });
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "clinic";
    let slug = base;
    let suffix = 0;
    while (await this.clinics.exists({ slug })) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    return slug;
  }
}
