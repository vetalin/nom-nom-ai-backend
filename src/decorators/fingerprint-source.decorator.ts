import { SetMetadata } from '@nestjs/common';

export type FingerprintSourceType = 'headers' | 'params' | 'query';
export const FINGERPRINT_SOURCE_KEY = 'fingerprint_source';

/**
 * Декоратор для указания источника fingerprint.
 * Используется вместе с FingerprintLimitGuard.
 *
 * @param source - Источник fingerprint ('headers' | 'params' | 'query')
 */
export const FingerprintSource = (source: FingerprintSourceType) =>
  SetMetadata(FINGERPRINT_SOURCE_KEY, source);
