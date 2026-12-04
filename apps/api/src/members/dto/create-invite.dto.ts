import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsIn } from "class-validator";
import { Role, ROLES } from "../../common/roles";

export class CreateInviteDto {
  @ApiProperty({ example: "sam.rivera@harbor-family.example" })
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: ROLES, example: "receptionist" })
  @IsIn(ROLES)
  role!: Role;
}
