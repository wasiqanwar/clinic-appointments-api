import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ClinicsService } from "./clinics.service";
import { CreateClinicDto } from "./dto/create-clinic.dto";
import { UpdateClinicDto } from "./dto/update-clinic.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { AccessPayload, ClinicAccessPayload, UserAccessPayload } from "../common/tokens";
import { UserTokenGuard } from "../common/guards/user-token.guard";
import { ClinicGuard } from "../common/guards/clinic.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";

@ApiTags("clinics")
@ApiBearerAuth()
@Controller("clinics")
export class ClinicsController {
  constructor(private readonly clinics: ClinicsService) {}

  @UseGuards(UserTokenGuard)
  @Post()
  create(@CurrentUser() user: UserAccessPayload, @Body() dto: CreateClinicDto) {
    return this.clinics.create(user.sub, dto);
  }

  @UseGuards(UserTokenGuard)
  @Get()
  list(@CurrentUser() user: UserAccessPayload) {
    return this.clinics.listForUser(user.sub);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.CLINIC_READ)
  @Get(":id")
  get(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    this.assertSameClinic(user, id);
    return this.clinics.get(id);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.CLINIC_UPDATE)
  @Patch(":id")
  update(
    @CurrentUser() user: ClinicAccessPayload,
    @Param("id") id: string,
    @Body() dto: UpdateClinicDto,
  ) {
    this.assertSameClinic(user, id);
    return this.clinics.update(id, user.sub, dto);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.CLINIC_DELETE)
  @Delete(":id")
  async remove(@CurrentUser() user: ClinicAccessPayload, @Param("id") id: string) {
    this.assertSameClinic(user, id);
    await this.clinics.softDelete(id, user.sub);
    return { ok: true };
  }

  private assertSameClinic(user: AccessPayload, id: string): void {
    if (user.typ !== "clinic" || user.clinicId !== id) {
      throw new NotFoundException("Clinic not found");
    }
  }
}
