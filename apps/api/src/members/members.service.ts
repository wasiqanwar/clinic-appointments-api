import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { createHash, randomBytes } from "crypto";
import { Model, Types } from "mongoose";
import { Membership, MembershipDocument } from "./membership.schema";
import { Role } from "../common/roles";
import { UsersService } from "../users/users.service";
import { AuditService } from "../audit/audit.service";
import { RealtimeService } from "../realtime/realtime.service";
import { CreateInviteDto } from "./dto/create-invite.dto";

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Membership.name)
    private readonly memberships: Model<MembershipDocument>,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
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

  async listByClinic(clinicId: string) {
    const members = await this.memberships
      .find({ clinicId: new Types.ObjectId(clinicId) })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return members.map((member) => ({
      id: member._id.toString(),
      userId: member.userId ? member.userId.toString() : null,
      email: member.email,
      role: member.role,
      status: member.status,
      inviteExpiresAt: member.inviteExpiresAt ?? null,
    }));
  }

  async invite(clinicId: string, actorId: string, dto: CreateInviteDto) {
    if (dto.role === "owner") {
      throw new BadRequestException("Invite a new member as admin, then transfer ownership");
    }
    const email = dto.email.toLowerCase().trim();
    const existing = await this.memberships
      .findOne({ clinicId: new Types.ObjectId(clinicId), email })
      .exec();
    if (existing && existing.status === "active") {
      throw new ConflictException("That person is already a member of this clinic");
    }

    const token = randomBytes(32).toString("base64url");
    const inviteTokenHash = this.hashToken(token);
    const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);
    const existingUser = await this.users.findByEmail(email);

    let membership: MembershipDocument;
    if (existing) {
      existing.role = dto.role;
      existing.status = "invited";
      existing.inviteTokenHash = inviteTokenHash;
      existing.inviteExpiresAt = inviteExpiresAt;
      if (existingUser) {
        existing.userId = existingUser._id as Types.ObjectId;
      }
      membership = await existing.save();
    } else {
      membership = await this.memberships.create({
        clinicId: new Types.ObjectId(clinicId),
        email,
        role: dto.role,
        status: "invited",
        inviteTokenHash,
        inviteExpiresAt,
        userId: existingUser ? existingUser._id : undefined,
      });
    }

    await this.audit.write({
      clinicId,
      actorId,
      action: "member.invited",
      resourceType: "membership",
      resourceId: membership.id as string,
      metadata: { email, role: dto.role },
    });
    this.realtime.emitMemberChanged(clinicId, {
      type: "member.invited",
      membershipId: membership.id as string,
      email,
      role: dto.role,
    });

    return {
      id: membership.id as string,
      email,
      role: dto.role,
      status: "invited" as const,
      expiresAt: inviteExpiresAt,
      token,
    };
  }

  async acceptInvite(token: string, userId: string, email: string) {
    const inviteTokenHash = this.hashToken(token);
    const membership = await this.memberships.findOne({ inviteTokenHash }).exec();
    if (!membership) {
      throw new NotFoundException("Invite not found");
    }
    if (membership.status !== "invited") {
      throw new BadRequestException("This invite has already been accepted");
    }
    if (!membership.inviteExpiresAt || membership.inviteExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException("This invite has expired");
    }
    if (membership.email !== email.toLowerCase().trim()) {
      throw new BadRequestException("This invite was sent to a different email address");
    }

    membership.userId = new Types.ObjectId(userId);
    membership.status = "active";
    membership.inviteTokenHash = undefined;
    membership.inviteExpiresAt = undefined;
    await membership.save();

    const clinicId = membership.clinicId.toString();
    await this.audit.write({
      clinicId,
      actorId: userId,
      action: "member.accepted",
      resourceType: "membership",
      resourceId: membership.id as string,
      metadata: { email: membership.email, role: membership.role },
    });
    this.realtime.emitMemberChanged(clinicId, {
      type: "member.accepted",
      membershipId: membership.id as string,
      email: membership.email,
      role: membership.role,
    });

    return {
      id: membership.id as string,
      clinicId,
      role: membership.role,
      status: membership.status,
    };
  }

  async changeRole(
    clinicId: string,
    actorId: string,
    userId: string,
    role: Role,
  ): Promise<MembershipDocument> {
    const membership = await this.requireActiveMember(clinicId, userId);
    if (membership.role === "owner" && role !== "owner") {
      await this.assertNotLastOwner(clinicId, membership.id as string);
    }
    const previous = membership.role;
    membership.role = role;
    await membership.save();
    await this.audit.write({
      clinicId,
      actorId,
      action: "member.role_changed",
      resourceType: "membership",
      resourceId: membership.id as string,
      metadata: { userId, from: previous, to: role },
    });
    this.realtime.emitMemberChanged(clinicId, {
      type: "member.role_changed",
      membershipId: membership.id as string,
      userId,
      role,
    });
    return membership;
  }

  async remove(clinicId: string, actorId: string, userId: string): Promise<void> {
    const membership = await this.memberships
      .findOne({
        clinicId: new Types.ObjectId(clinicId),
        userId: new Types.ObjectId(userId),
      })
      .exec();
    if (!membership) {
      throw new NotFoundException("Member not found");
    }
    if (membership.role === "owner" && membership.status === "active") {
      await this.assertNotLastOwner(clinicId, membership.id as string);
    }
    await membership.deleteOne();
    await this.audit.write({
      clinicId,
      actorId,
      action: "member.removed",
      resourceType: "membership",
      resourceId: membership.id as string,
      metadata: { userId, email: membership.email, role: membership.role },
    });
    this.realtime.emitMemberChanged(clinicId, {
      type: "member.removed",
      membershipId: membership.id as string,
      userId,
    });
  }

  async requireActiveMember(clinicId: string, userId: string): Promise<MembershipDocument> {
    const membership = await this.findActive(clinicId, userId);
    if (!membership) {
      throw new NotFoundException("Member not found");
    }
    return membership;
  }

  private async assertNotLastOwner(clinicId: string, membershipId: string): Promise<void> {
    const owners = await this.memberships.countDocuments({
      clinicId: new Types.ObjectId(clinicId),
      role: "owner",
      status: "active",
      _id: { $ne: new Types.ObjectId(membershipId) },
    });
    if (owners === 0) {
      throw new BadRequestException("A clinic must keep at least one owner");
    }
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
