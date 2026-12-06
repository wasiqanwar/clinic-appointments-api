import { Injectable } from "@nestjs/common";
import { ThrottlerStorage } from "@nestjs/throttler";
import { RedisService } from "./redis.service";

type ThrottlerStorageRecord = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: RedisService) {}

  async increment(
    key: string,
    ttlMilliseconds: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const redisKey = `throttle:${throttlerName}:${key}`;
    const hits = await this.redis.client.incr(redisKey);
    if (hits === 1) {
      await this.redis.client.pexpire(redisKey, ttlMilliseconds);
    }
    const pttl = await this.redis.client.pttl(redisKey);
    const timeToExpire = Math.max(pttl, 0);
    const isBlocked = hits > limit;
    if (isBlocked && blockDuration > 0) {
      await this.redis.client.pexpire(redisKey, blockDuration);
    }
    return {
      totalHits: hits,
      timeToExpire,
      isBlocked,
      timeToBlockExpire: isBlocked ? blockDuration : 0,
    };
  }
}
