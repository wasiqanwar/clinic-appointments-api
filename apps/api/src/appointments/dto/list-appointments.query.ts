import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsDateString, IsMongoId, IsOptional } from "class-validator";

export class ListAppointmentsQuery {
  @ApiPropertyOptional({ description: "UTC calendar day, YYYY-MM-DD" })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  practitionerId?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  includeCancelled?: boolean;
}
