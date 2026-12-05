import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PatientsService } from "./patients.service";
import { CreatePatientDto } from "./dto/create-patient.dto";
import { UpdatePatientDto } from "./dto/update-patient.dto";
import { ClinicGuard } from "../common/guards/clinic.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ClinicAccessPayload } from "../common/tokens";

@ApiTags("patients")
@ApiBearerAuth()
@UseGuards(ClinicGuard, PermissionsGuard)
@Controller("patients")
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @RequirePermissions(PERMISSIONS.PATIENTS_WRITE)
  @Post()
  create(@CurrentUser() user: ClinicAccessPayload, @Body() dto: CreatePatientDto) {
    return this.patients.create(user.clinicId, user.sub, dto);
  }

  @RequirePermissions(PERMISSIONS.PATIENTS_READ)
  @Get()
  list(@CurrentUser() user: ClinicAccessPayload) {
    return this.patients.list(user.clinicId);
  }

  @RequirePermissions(PERMISSIONS.PATIENTS_READ)
  @Get(":id")
  get(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    return this.patients.get(user.clinicId, id);
  }

  @RequirePermissions(PERMISSIONS.PATIENTS_WRITE)
  @Patch(":id")
  update(
    @CurrentUser() user: ClinicAccessPayload,
    @Param("id") id: string,
    @Body() dto: UpdatePatientDto,
  ) {
    return this.patients.update(user.clinicId, user.sub, id, dto);
  }

  @RequirePermissions(PERMISSIONS.PATIENTS_WRITE)
  @Delete(":id")
  async remove(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    await this.patients.softDelete(user.clinicId, user.sub, id);
    return { ok: true };
  }
}
