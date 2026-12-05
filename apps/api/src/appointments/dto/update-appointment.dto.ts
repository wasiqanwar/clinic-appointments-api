import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsIn, IsMongoId, IsOptional } from "class-validator";
import { APPOINTMENT_STATUSES, AppointmentStatus } from "../appointment.schema";

export class UpdateAppointmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  patientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  practitionerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @ApiPropertyOptional({ enum: APPOINTMENT_STATUSES })
  @IsOptional()
  @IsIn(APPOINTMENT_STATUSES)
  status?: AppointmentStatus;
}
