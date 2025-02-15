import { SetMetadata } from '@nestjs/common';
import { LimitType } from '../services/fingerprint.service';

export const FINGERPRINT_LIMIT_KEY = 'fingerprint_limit_type';
export const CheckFingerprintLimit = (limitType: LimitType) =>
  SetMetadata(FINGERPRINT_LIMIT_KEY, limitType);
