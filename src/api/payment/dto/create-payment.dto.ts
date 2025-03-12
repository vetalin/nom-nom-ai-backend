import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentType } from '../payment.entity';

export class CreatePaymentDto {
  @IsEnum(PaymentType)
  type: PaymentType;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  returnUrl?: string;

  @IsBoolean()
  @IsOptional()
  savePaymentMethod?: boolean;
}
