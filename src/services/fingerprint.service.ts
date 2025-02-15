import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';

export enum LimitType {
  RECIPE_GENERATION = 'recipe_generation',
  DISH_SEARCH = 'dish_search',
  RECIPE_CHAT = 'recipe_chat',
  // Добавьте другие типы лимитов по мере необходимости
}

interface LimitConfig {
  limit: number;
  resetTime: number; // в секундах
}

const LIMITS_CONFIG: Record<LimitType, LimitConfig> = {
  [LimitType.RECIPE_GENERATION]: {
    limit: 5,
    resetTime: 24 * 60 * 60, // 24 часа
  },
  [LimitType.DISH_SEARCH]: {
    limit: 10,
    resetTime: 24 * 60 * 60, // 24 часа
  },
  [LimitType.RECIPE_CHAT]: {
    limit: 15,
    resetTime: 24 * 60 * 60, // 24 часа
  },
};

@Injectable()
export class FingerprintService {
  constructor(private readonly redis: Redis) {}

  private getLimitKey(fingerprint: string, limitType: LimitType): string {
    return `fingerprint:limit:${limitType}:${fingerprint}`;
  }

  async trackUsage(
    fingerprint: string,
    limitType: LimitType,
  ): Promise<boolean> {
    const limitKey = this.getLimitKey(fingerprint, limitType);
    const config = LIMITS_CONFIG[limitType];

    if (!config) {
      throw new Error(`Неизвестный тип лимита: ${limitType}`);
    }

    // Получаем текущее количество использований
    const currentUsage = await this.redis.get(limitKey);

    if (!currentUsage) {
      // Если записи нет, создаем новую с указанным TTL
      await this.redis.set(limitKey, '1', 'EX', config.resetTime);
      return true;
    }

    const usageCount = parseInt(currentUsage);
    if (usageCount >= config.limit) {
      return false;
    }

    // Увеличиваем счетчик использований
    await this.redis.incr(limitKey);
    // Обновляем TTL если он меньше половины времени сброса
    const ttl = await this.redis.ttl(limitKey);
    if (ttl < config.resetTime / 2) {
      await this.redis.expire(limitKey, config.resetTime);
    }

    return true;
  }

  async getRemainingUsage(
    fingerprint: string,
    limitType: LimitType,
  ): Promise<number> {
    const limitKey = this.getLimitKey(fingerprint, limitType);
    const config = LIMITS_CONFIG[limitType];

    if (!config) {
      throw new Error(`Неизвестный тип лимита: ${limitType}`);
    }

    const currentUsage = await this.redis.get(limitKey);

    if (!currentUsage) {
      return config.limit;
    }

    const usageCount = parseInt(currentUsage);
    return Math.max(0, config.limit - usageCount);
  }

  async getLimitResetTime(
    fingerprint: string,
    limitType: LimitType,
  ): Promise<number> {
    const limitKey = this.getLimitKey(fingerprint, limitType);
    return await this.redis.ttl(limitKey);
  }

  async getAllLimits(
    fingerprint: string,
  ): Promise<Record<LimitType, { remaining: number; resetTime: number }>> {
    const result: Record<LimitType, { remaining: number; resetTime: number }> =
      {} as any;

    for (const limitType of Object.values(LimitType)) {
      const [remaining, resetTime] = await Promise.all([
        this.getRemainingUsage(fingerprint, limitType),
        this.getLimitResetTime(fingerprint, limitType),
      ]);

      result[limitType] = {
        remaining,
        resetTime,
      };
    }

    return result;
  }

  async saveFingerprint(userId: string, fingerprint: string): Promise<void> {
    // Сохраняем fingerprint с TTL 24 часа
    await this.redis.set(`fingerprint:${userId}`, fingerprint, 'EX', 86400);
  }

  async getFingerprint(userId: string): Promise<string | null> {
    return await this.redis.get(`fingerprint:${userId}`);
  }
}
