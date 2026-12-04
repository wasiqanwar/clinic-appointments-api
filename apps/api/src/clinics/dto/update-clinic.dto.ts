import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class UpdateClinicDto {
  @ApiProperty({ example: "Harbor Family Clinic" })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}
