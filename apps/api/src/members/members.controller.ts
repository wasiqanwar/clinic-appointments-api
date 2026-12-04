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
import { MembersService } from "./members.service";
import { CreateInviteDto } from "./dto/create-invite.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";
import { ClinicGuard } from "../common/guards/clinic.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { UserTokenGuard } from "../common/guards/user-token.guard";
import { RequirePermissions } from "../common/decorators/permissions.decorator";
import { PERMISSIONS } from "../common/permissions";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { ClinicAccessPayload, UserAccessPayload } from "../common/tokens";

@ApiTags("members")
@ApiBearerAuth()
@Controller()
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MEMBERS_READ)
  @Get("members")
  list(@CurrentUser() user: ClinicAccessPayload) {
    return this.members.listByClinic(user.clinicId);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MEMBERS_INVITE)
  @Post("members/invites")
  invite(@CurrentUser() user: ClinicAccessPayload, @Body() dto: CreateInviteDto) {
    return this.members.invite(user.clinicId, user.sub, dto);
  }

  @UseGuards(UserTokenGuard)
  @Post("invites/:token/accept")
  accept(
    @CurrentUser() user: UserAccessPayload,
    @Param("token") token: string,
  ) {
    return this.members.acceptInvite(token, user.sub, user.email);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  @Patch("members/:userId")
  changeRole(
    @CurrentUser() user: ClinicAccessPayload,
    @Param("userId") userId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.members.changeRole(user.clinicId, user.sub, userId, dto.role);
  }

  @UseGuards(ClinicGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  @Delete("members/:userId")
  async remove(
    @CurrentUser() user: ClinicAccessPayload,
    @Param("userId") userId: string,
  ) {
    await this.members.remove(user.clinicId, user.sub, userId);
    return { ok: true };
  }
}
