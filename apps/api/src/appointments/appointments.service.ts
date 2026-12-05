import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import {
  Appointment,
  AppointmentDocument,
} from "./appointment.schema";
import { canTransition } from "./appointment-status";
import { CreateAppointmentDto } from "./dto/create-appointment.dto";
import { UpdateAppointmentDto } from "./dto/update-appointment.dto";
import { ListAppointmentsQuery } from "./dto/list-appointments.query";
import { PatientsService } from "../patients/patients.service";
import { MembersService } from "../members/members.service";
import { AuditService } from "../audit/audit.service";
import { RealtimeService } from "../realtime/realtime.service";
import { Role } from "../common/roles";

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectModel(Appointment.name)
    private readonly appointments: Model<AppointmentDocument>,
    private readonly patients: PatientsService,
    private readonly members: MembersService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
  ) {}

  async create(clinicId: string, actorId: string, dto: CreateAppointmentDto) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    this.assertTimeRange(startsAt, endsAt);
    await this.patients.get(clinicId, dto.patientId);
    await this.assertAssignablePractitioner(clinicId, dto.practitionerId);
    await this.assertNoOverlap(clinicId, dto.practitionerId, startsAt, endsAt);

    const appointment = await this.appointments.create({
      clinicId: new Types.ObjectId(clinicId),
      patientId: new Types.ObjectId(dto.patientId),
      practitionerId: new Types.ObjectId(dto.practitionerId),
      startsAt,
      endsAt,
      status: "scheduled",
      createdBy: new Types.ObjectId(actorId),
    });

    await this.audit.write({
      clinicId,
      actorId,
      action: "appointment.created",
      resourceType: "appointment",
      resourceId: appointment.id as string,
      metadata: {
        patientId: dto.patientId,
        practitionerId: dto.practitionerId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      },
    });
    this.realtime.emitAppointment(clinicId, "appointment.created", {
      appointment: this.serialize(appointment),
    });
    return appointment;
  }

  async list(clinicId: string, query: ListAppointmentsQuery, actor: { sub: string; role: Role }) {
    const filter: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
    };
    if (!query.includeCancelled) {
      filter.status = { $ne: "cancelled" };
    }
    if (query.practitionerId) {
      filter.practitionerId = new Types.ObjectId(query.practitionerId);
    }
    if (query.date) {
      const day = query.date.slice(0, 10);
      const start = new Date(`${day}T00:00:00.000Z`);
      const end = new Date(`${day}T23:59:59.999Z`);
      filter.startsAt = { $gte: start, $lte: end };
    }
    if (actor.role === "practitioner") {
      filter.practitionerId = new Types.ObjectId(actor.sub);
    }

    return this.appointments.find(filter).sort({ startsAt: 1 }).exec();
  }

  async get(clinicId: string, id: string, actor: { sub: string; role: Role }) {
    const appointment = await this.appointments
      .findOne({ _id: id, clinicId: new Types.ObjectId(clinicId) })
      .exec();
    if (!appointment) {
      throw new NotFoundException("Appointment not found");
    }
    this.assertCanView(appointment, actor);
    return appointment;
  }

  async update(
    clinicId: string,
    actor: { sub: string; role: Role },
    id: string,
    dto: UpdateAppointmentDto,
  ) {
    const appointment = await this.get(clinicId, id, actor);
    const rescheduling =
      dto.startsAt !== undefined ||
      dto.endsAt !== undefined ||
      dto.practitionerId !== undefined ||
      dto.patientId !== undefined;

    if (rescheduling) {
      if (actor.role === "practitioner") {
        throw new ForbiddenException("Practitioners cannot reschedule appointments");
      }
      if (appointment.status !== "scheduled") {
        throw new BadRequestException("Only scheduled appointments can be rescheduled");
      }
      const startsAt = dto.startsAt ? new Date(dto.startsAt) : appointment.startsAt;
      const endsAt = dto.endsAt ? new Date(dto.endsAt) : appointment.endsAt;
      const practitionerId = dto.practitionerId ?? appointment.practitionerId.toString();
      const patientId = dto.patientId ?? appointment.patientId.toString();
      this.assertTimeRange(startsAt, endsAt);
      await this.patients.get(clinicId, patientId);
      await this.assertAssignablePractitioner(clinicId, practitionerId);
      await this.assertNoOverlap(
        clinicId,
        practitionerId,
        startsAt,
        endsAt,
        appointment.id as string,
      );
      appointment.startsAt = startsAt;
      appointment.endsAt = endsAt;
      appointment.practitionerId = new Types.ObjectId(practitionerId);
      appointment.patientId = new Types.ObjectId(patientId);
    }

    if (dto.status && dto.status !== appointment.status) {
      this.assertCanChangeStatus(appointment, actor);
      if (!canTransition(appointment.status, dto.status)) {
        throw new BadRequestException(
          `Cannot change status from ${appointment.status} to ${dto.status}`,
        );
      }
      appointment.status = dto.status;
    }

    await appointment.save();
    await this.audit.write({
      clinicId,
      actorId: actor.sub,
      action: "appointment.updated",
      resourceType: "appointment",
      resourceId: appointment.id as string,
      metadata: {
        status: appointment.status,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        practitionerId: appointment.practitionerId.toString(),
      },
    });
    this.realtime.emitAppointment(clinicId, "appointment.updated", {
      appointment: this.serialize(appointment),
    });
    return appointment;
  }

  async cancel(clinicId: string, actor: { sub: string; role: Role }, id: string) {
    const appointment = await this.get(clinicId, id, actor);
    if (actor.role === "practitioner") {
      throw new ForbiddenException("Practitioners cannot cancel appointments");
    }
    if (!canTransition(appointment.status, "cancelled")) {
      throw new BadRequestException(
        `Cannot cancel an appointment in ${appointment.status} status`,
      );
    }
    appointment.status = "cancelled";
    await appointment.save();
    await this.audit.write({
      clinicId,
      actorId: actor.sub,
      action: "appointment.cancelled",
      resourceType: "appointment",
      resourceId: appointment.id as string,
    });
    this.realtime.emitAppointment(clinicId, "appointment.cancelled", {
      appointment: this.serialize(appointment),
    });
    return appointment;
  }

  private assertTimeRange(startsAt: Date, endsAt: Date): void {
    if (!(startsAt.getTime() < endsAt.getTime())) {
      throw new BadRequestException("endsAt must be after startsAt");
    }
  }

  private async assertAssignablePractitioner(clinicId: string, practitionerId: string) {
    const membership = await this.members.findActive(clinicId, practitionerId);
    if (!membership || membership.role !== "practitioner") {
      throw new BadRequestException(
        "The assignee must be an active practitioner in this clinic",
      );
    }
  }

  private async assertNoOverlap(
    clinicId: string,
    practitionerId: string,
    startsAt: Date,
    endsAt: Date,
    excludeId?: string,
  ): Promise<void> {
    const filter: Record<string, unknown> = {
      clinicId: new Types.ObjectId(clinicId),
      practitionerId: new Types.ObjectId(practitionerId),
      status: { $ne: "cancelled" },
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    const conflict = await this.appointments.exists(filter);
    if (conflict) {
      throw new BadRequestException(
        "This practitioner already has an appointment that overlaps that time",
      );
    }
  }

  private assertCanView(
    appointment: AppointmentDocument,
    actor: { sub: string; role: Role },
  ): void {
    if (
      actor.role === "practitioner" &&
      appointment.practitionerId.toString() !== actor.sub
    ) {
      throw new NotFoundException("Appointment not found");
    }
  }

  private assertCanChangeStatus(
    appointment: AppointmentDocument,
    actor: { sub: string; role: Role },
  ): void {
    if (
      actor.role === "practitioner" &&
      appointment.practitionerId.toString() !== actor.sub
    ) {
      throw new ForbiddenException("You can only update your own appointments");
    }
  }

  private serialize(appointment: AppointmentDocument) {
    return {
      id: appointment.id as string,
      clinicId: appointment.clinicId.toString(),
      patientId: appointment.patientId.toString(),
      practitionerId: appointment.practitionerId.toString(),
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      status: appointment.status,
      createdBy: appointment.createdBy.toString(),
    };
  }
}
