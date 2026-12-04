import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { Type } from "class-transformer";
import { AuditService } from "./audit.service";
import { ClinicGuard } from "../common/guards/clinic.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ClinicAccessPayload } from "../common/tokens";

class AuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

@ApiTags("audit")
@ApiBearerAuth()
@UseGuards(ClinicGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.AUDIT_READ)
@Controller("audit-logs")
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@CurrentUser() user: ClinicAccessPayload, @Query() query: AuditQueryDto) {
    return this.audit.list(user.clinicId, query.page, query.limit);
  }
}
