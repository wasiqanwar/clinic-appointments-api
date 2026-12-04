import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import { Role, ROLES } from "../../common/roles";

export class UpdateRoleDto {
  @ApiProperty({ enum: ROLES })
  @IsIn(ROLES)
  role!: Role;
}
