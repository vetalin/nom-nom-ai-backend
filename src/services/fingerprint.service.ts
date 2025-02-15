import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class FingerprintService {
  constructor(private readonly redis: Redis) {}

  async saveFingerprint(userId: string, fingerprint: string): Promise<void> {
    // Сохраняем fingerprint с TTL 24 часа
    await this.redis.set(`fingerprint:${userId}`, fingerprint, 'EX', 86400);
  }

  async getFingerprint(userId: string): Promise<string | null> {
    return await this.redis.get(`fingerprint:${userId}`);
  }
}
