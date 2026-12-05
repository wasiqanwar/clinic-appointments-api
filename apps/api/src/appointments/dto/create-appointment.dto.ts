import { ApiProperty } from "@nestjs/swagger";
import { IsDateString, IsMongoId } from "class-validator";

export class CreateAppointmentDto {
  @ApiProperty()
  @IsMongoId()
  patientId!: string;

  @ApiProperty()
  @IsMongoId()
  practitionerId!: string;

  @ApiProperty({ example: "2026-12-01T09:00:00.000Z" })
  @IsDateString()
  startsAt!: string;

  @ApiProperty({ example: "2026-12-01T09:30:00.000Z" })
  @IsDateString()
  endsAt!: string;
}
