import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateClinicDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}
