import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { Membership, MembershipDocument } from "./membership.schema";
import { UsersService } from "../users/users.service";

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Membership.name)
    private readonly memberships: Model<MembershipDocument>,
    private readonly users: UsersService,
  ) {}

  async createOwner(clinicId: string, userId: string): Promise<MembershipDocument> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return this.memberships.create({
      clinicId: new Types.ObjectId(clinicId),
      userId: new Types.ObjectId(userId),
      email: user.email,
      role: "owner",
      status: "active",
    });
  }

  findActive(clinicId: string, userId: string): Promise<MembershipDocument | null> {
    return this.memberships
      .findOne({
        clinicId: new Types.ObjectId(clinicId),
        userId: new Types.ObjectId(userId),
        status: "active",
      })
      .exec();
  }

  listByUser(userId: string): Promise<MembershipDocument[]> {
    return this.memberships
      .find({ userId: new Types.ObjectId(userId), status: "active" })
      .exec();
  }
}
