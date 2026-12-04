import { IsEmail, IsIn } from "class-validator";
import { Role, ROLES } from "../../common/roles";

export class CreateInviteDto {
  @IsEmail()
  email!: string;

  @IsIn(ROLES)
  role!: Role;
}
