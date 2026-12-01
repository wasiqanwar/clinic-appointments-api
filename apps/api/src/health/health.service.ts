import { Injectable } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import { Connection } from "mongoose";
import { RedisService } from "../common/redis/redis.service";

@Injectable()
export class HealthService {
  constructor(
    @InjectConnection() private readonly mongo: Connection,
    private readonly redis: RedisService,
  ) {}

  async check() {
    const mongoUp = this.mongo.readyState === 1;
    let redisUp = false;
    try {
      redisUp = await this.redis.ping();
    } catch {
      redisUp = false;
    }
    const ok = mongoUp && redisUp;
    return {
      status: ok ? "ok" : "degraded",
      mongo: mongoUp ? "up" : "down",
      redis: redisUp ? "up" : "down",
    };
  }
}
