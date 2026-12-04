import { IsIn } from "class-validator";
import { Role, ROLES } from "../../common/roles";

export class UpdateRoleDto {
  @IsIn(ROLES)
  role!: Role;
}
