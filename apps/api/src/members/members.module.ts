import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Membership, MembershipSchema } from "./membership.schema";
import { MembersService } from "./members.service";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Membership.name, schema: MembershipSchema }]),
    UsersModule,
  ],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}
