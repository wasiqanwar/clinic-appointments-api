import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { ClinicsService } from "./clinics.service";
import { CreateClinicDto } from "./dto/create-clinic.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { UserAccessPayload } from "../common/tokens";
import { UserTokenGuard } from "../common/guards/user-token.guard";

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
}
