import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';

export enum LimitType {
  RECIPE_GENERATION = 'recipe_generation',
  DISH_SEARCH = 'dish_search',
  RECIPE_CHAT = 'recipe_chat',
  // Add other limit types as needed
}

interface LimitConfig {
  limit: number;
  resetTime: number; // in seconds
}

interface UserLimits {
  authenticated: LimitConfig;
  anonymous: LimitConfig;
}

const LIMITS_CONFIG: Record<LimitType, UserLimits> = {
  [LimitType.RECIPE_GENERATION]: {
    authenticated: {
      limit: 10,
      resetTime: 12 * 60 * 60, // 12 hours
    },
    anonymous: {
      limit: 5,
      resetTime: 12 * 60 * 60,
    },
  },
  [LimitType.DISH_SEARCH]: {
    authenticated: {
      limit: 20,
      resetTime: 12 * 60 * 60,
    },
    anonymous: {
      limit: 10,
      resetTime: 12 * 60 * 60,
    },
  },
  [LimitType.RECIPE_CHAT]: {
    authenticated: {
      limit: 30,
      resetTime: 12 * 60 * 60,
    },
    anonymous: {
      limit: 15,
      resetTime: 12 * 60 * 60,
    },
  },
};

@Injectable()
export class FingerprintService {
  constructor(private readonly redis: Redis) {}

  private getLimitKey(
    identifier: string,
    limitType: LimitType,
    isAuthenticated: boolean,
  ): string {
    const prefix = isAuthenticated ? 'user' : 'fingerprint';
    return `${prefix}:limit:${limitType}:${identifier}`;
  }

  private getLimitConfig(
    limitType: LimitType,
    isAuthenticated: boolean,
  ): LimitConfig {
    const config = LIMITS_CONFIG[limitType];
    if (!config) {
      throw new Error(`Unknown limit type: ${limitType}`);
    }
    return isAuthenticated ? config.authenticated : config.anonymous;
  }

  async trackUsage(
    identifier: string, // fingerprint or userId
    limitType: LimitType,
    isAuthenticated: boolean = false,
  ): Promise<boolean> {
    const limitKey = this.getLimitKey(identifier, limitType, isAuthenticated);
    const config = this.getLimitConfig(limitType, isAuthenticated);

    // Get current usage count
    const currentUsage = await this.redis.get(limitKey);

    if (!currentUsage) {
      // If the record doesn't exist, create a new one with the specified TTL
      await this.redis.set(limitKey, '1', 'EX', config.resetTime);
      return true;
    }

    const usageCount = parseInt(currentUsage);
    if (usageCount >= config.limit) {
      return false;
    }

    // Increment usage count
    await this.redis.incr(limitKey);
    // Update TTL if it's less than half the reset time
    const ttl = await this.redis.ttl(limitKey);
    if (ttl < config.resetTime / 2) {
      await this.redis.expire(limitKey, config.resetTime);
    }

    return true;
  }

  async getRemainingUsage(
    identifier: string,
    limitType: LimitType,
    isAuthenticated: boolean = false,
  ): Promise<number> {
    const limitKey = this.getLimitKey(identifier, limitType, isAuthenticated);
    const config = this.getLimitConfig(limitType, isAuthenticated);

    const currentUsage = await this.redis.get(limitKey);

    if (!currentUsage) {
      return config.limit;
    }

    const usageCount = parseInt(currentUsage);
    return Math.max(0, config.limit - usageCount);
  }

  async getLimitResetTime(
    identifier: string,
    limitType: LimitType,
    isAuthenticated: boolean = false,
  ): Promise<number> {
    const limitKey = this.getLimitKey(identifier, limitType, isAuthenticated);
    return await this.redis.ttl(limitKey);
  }

  async getAllLimits(
    identifier: string,
    isAuthenticated: boolean = false,
  ): Promise<
    Record<LimitType, { remaining: number; resetTime: number; limit: number }>
  > {
    const result: Record<
      LimitType,
      { remaining: number; resetTime: number; limit: number }
    > = {} as any;

    for (const limitType of Object.values(LimitType)) {
      const config = this.getLimitConfig(limitType, isAuthenticated);
      const [remaining, resetTime] = await Promise.all([
        this.getRemainingUsage(identifier, limitType, isAuthenticated),
        this.getLimitResetTime(identifier, limitType, isAuthenticated),
      ]);

      result[limitType] = {
        remaining,
        resetTime,
        limit: config.limit,
      };
    }

    return result;
  }
}
