import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AppointmentsService } from "./appointments.service";
import { CreateAppointmentDto } from "./dto/create-appointment.dto";
import { UpdateAppointmentDto } from "./dto/update-appointment.dto";
import { ListAppointmentsQuery } from "./dto/list-appointments.query";
import { ClinicGuard } from "../common/guards/clinic.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ClinicAccessPayload } from "../common/tokens";

@ApiTags("appointments")
@ApiBearerAuth()
@UseGuards(ClinicGuard, PermissionsGuard)
@Controller("appointments")
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @RequirePermissions(PERMISSIONS.APPOINTMENTS_CREATE)
  @Post()
  create(
    @CurrentUser() user: ClinicAccessPayload,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.appointments.create(user.clinicId, user.sub, dto);
  }

  @RequirePermissions(PERMISSIONS.APPOINTMENTS_READ)
  @Get()
  list(
    @CurrentUser() user: ClinicAccessPayload,
    @Query() query: ListAppointmentsQuery,
  ) {
    return this.appointments.list(user.clinicId, query, user);
  }

  @RequirePermissions(PERMISSIONS.APPOINTMENTS_READ)
  @Get(":id")
  get(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    return this.appointments.get(user.clinicId, id, user);
  }

  @RequirePermissions(PERMISSIONS.APPOINTMENTS_STATUS)
  @Patch(":id")
  update(
    @CurrentUser() user: ClinicAccessPayload,
    @Param("id") id: string,
    @Body() dto: UpdateAppointmentDto,
  ) {
    return this.appointments.update(user.clinicId, user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.APPOINTMENTS_CANCEL)
  @Delete(":id")
  cancel(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    return this.appointments.cancel(user.clinicId, user, id);
  }
}
