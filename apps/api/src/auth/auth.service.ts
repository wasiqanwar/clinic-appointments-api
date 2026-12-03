import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { randomUUID } from "crypto";
import { RedisService } from "../common/redis/redis.service";
import {
  ClinicAccessPayload,
  RefreshPayload,
  UserAccessPayload,
} from "../common/tokens";
import { Role } from "../common/roles";
import { UsersService } from "../users/users.service";
import { MembersService } from "../members/members.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

const REFRESH_PREFIX = "refresh:";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly members: MembersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException("An account with that email already exists");
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
    });
    return this.issueUserTokens(user.id as string, user.email);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }
    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException("Invalid email or password");
    }
    return this.issueUserTokens(user.id as string, user.email);
  }

  async refresh(refreshToken: string) {
    const payload = this.verifyRefresh(refreshToken);
    const stored = await this.redis.client.get(this.refreshKey(payload.jti));
    if (stored !== payload.sub) {
      throw new UnauthorizedException("Invalid refresh token");
    }
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException("Invalid refresh token");
    }
    await this.redis.client.del(this.refreshKey(payload.jti));
    return this.issueUserTokens(user.id as string, user.email);
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = this.verifyRefresh(refreshToken);
      await this.redis.client.del(this.refreshKey(payload.jti));
    } catch {
      // Expired or invalid tokens are treated as already logged out.
    }
  }

  async issueClinicToken(userId: string, email: string, clinicId: string) {
    const membership = await this.members.findActive(clinicId, userId);
    if (!membership) {
      throw new UnauthorizedException("You are not an active member of this clinic");
    }
    const payload: ClinicAccessPayload = {
      typ: "clinic",
      sub: userId,
      email,
      clinicId,
      role: membership.role as Role,
    };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      expiresIn: this.ttlSeconds(this.config.get<string>("JWT_ACCESS_TTL") ?? "15m"),
    });
    return { accessToken, clinicId, role: membership.role };
  }

  private async issueUserTokens(userId: string, email: string) {
    const accessPayload: UserAccessPayload = { typ: "user", sub: userId, email };
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      expiresIn: this.ttlSeconds(this.config.get<string>("JWT_ACCESS_TTL") ?? "15m"),
    });
    const jti = randomUUID();
    const refreshPayload: RefreshPayload = { typ: "refresh", sub: userId, jti };
    const refreshTtl = this.ttlSeconds(this.config.get<string>("JWT_REFRESH_TTL") ?? "7d");
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      expiresIn: refreshTtl,
    });
    await this.redis.client.set(this.refreshKey(jti), userId, "EX", refreshTtl);
    return { accessToken, refreshToken };
  }

  private verifyRefresh(token: string): RefreshPayload {
    try {
      const payload = this.jwt.verify<RefreshPayload>(token, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      });
      if (payload.typ !== "refresh" || !payload.jti || !payload.sub) {
        throw new UnauthorizedException("Invalid refresh token");
      }
      return payload;
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
  }

  private refreshKey(jti: string): string {
    return `${REFRESH_PREFIX}${jti}`;
  }

  private ttlSeconds(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) {
      return 60 * 60 * 24 * 7;
    }
    const value = Number(match[1]);
    const unit = match[2];
    if (unit === "s") return value;
    if (unit === "m") return value * 60;
    if (unit === "h") return value * 60 * 60;
    return value * 60 * 60 * 24;
  }
}
