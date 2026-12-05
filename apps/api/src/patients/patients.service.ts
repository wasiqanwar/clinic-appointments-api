import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { Patient, PatientDocument } from "./patient.schema";
import { Appointment, AppointmentDocument } from "../appointments/appointment.schema";
import { AuditService } from "../audit/audit.service";
import { CreatePatientDto } from "./dto/create-patient.dto";
import { UpdatePatientDto } from "./dto/update-patient.dto";

@Injectable()
export class PatientsService {
  constructor(
    @InjectModel(Patient.name) private readonly patients: Model<PatientDocument>,
    @InjectModel(Appointment.name)
    private readonly appointments: Model<AppointmentDocument>,
    private readonly audit: AuditService,
  ) {}

  async create(clinicId: string, actorId: string, dto: CreatePatientDto) {
    const patient = await this.patients.create({
      clinicId: new Types.ObjectId(clinicId),
      name: dto.name.trim(),
      email: dto.email?.toLowerCase().trim(),
      phone: dto.phone?.trim(),
      dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
    });
    await this.audit.write({
      clinicId,
      actorId,
      action: "patient.created",
      resourceType: "patient",
      resourceId: patient.id as string,
      metadata: { name: patient.name },
    });
    return patient;
  }

  list(clinicId: string) {
    return this.patients
      .find({ clinicId: new Types.ObjectId(clinicId) })
      .sort({ name: 1 })
      .exec();
  }

  async get(clinicId: string, id: string) {
    const patient = await this.patients
      .findOne({ _id: id, clinicId: new Types.ObjectId(clinicId) })
      .exec();
    if (!patient) {
      throw new NotFoundException("Patient not found");
    }
    return patient;
  }

  async update(clinicId: string, actorId: string, id: string, dto: UpdatePatientDto) {
    const patient = await this.get(clinicId, id);
    if (dto.name !== undefined) patient.name = dto.name.trim();
    if (dto.email !== undefined) patient.email = dto.email.toLowerCase().trim();
    if (dto.phone !== undefined) patient.phone = dto.phone.trim();
    if (dto.dateOfBirth !== undefined) patient.dateOfBirth = new Date(dto.dateOfBirth);
    await patient.save();
    await this.audit.write({
      clinicId,
      actorId,
      action: "patient.updated",
      resourceType: "patient",
      resourceId: id,
      metadata: { name: patient.name },
    });
    return patient;
  }

  async softDelete(clinicId: string, actorId: string, id: string): Promise<void> {
    await this.get(clinicId, id);
    const future = await this.appointments.exists({
      clinicId: new Types.ObjectId(clinicId),
      patientId: new Types.ObjectId(id),
      status: "scheduled",
      startsAt: { $gt: new Date() },
    });
    if (future) {
      throw new BadRequestException(
        "This patient still has a future scheduled appointment",
      );
    }
    await this.patients.updateOne(
      { _id: id, clinicId: new Types.ObjectId(clinicId) },
      { $set: { deletedAt: new Date() } },
    );
    await this.audit.write({
      clinicId,
      actorId,
      action: "patient.deleted",
      resourceType: "patient",
      resourceId: id,
    });
  }
}
