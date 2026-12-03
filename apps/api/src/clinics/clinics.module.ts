import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Clinic, ClinicSchema } from "./clinic.schema";
import { ClinicsService } from "./clinics.service";
import { ClinicsController } from "./clinics.controller";
import { MembersModule } from "../members/members.module";

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Clinic.name, schema: ClinicSchema }]),
    MembersModule,
  ],
  controllers: [ClinicsController],
  providers: [ClinicsService],
  exports: [ClinicsService],
})
export class ClinicsModule {}
