import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum YooMoneyEventType {
  PAYMENT_WAITING_FOR_CAPTURE = 'payment.waiting_for_capture',
  PAYMENT_SUCCEEDED = 'payment.succeeded',
  PAYMENT_CANCELED = 'payment.canceled',
  REFUND_SUCCEEDED = 'refund.succeeded',
}

export class PaymentAmount {
  @IsString()
  @IsNotEmpty()
  value: string;

  @IsString()
  @IsNotEmpty()
  currency: string;
}

export class ThreeDSecure {
  @IsBoolean()
  applied: boolean;
}

export class AuthorizationDetails {
  @IsString()
  @IsOptional()
  rrn?: string;

  @IsString()
  @IsOptional()
  auth_code?: string;

  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => ThreeDSecure)
  three_d_secure?: ThreeDSecure;
}

export class CardDetails {
  @IsString()
  @IsOptional()
  first6?: string;

  @IsString()
  @IsNotEmpty()
  last4: string;

  @IsString()
  @IsOptional()
  expiry_month?: string;

  @IsString()
  @IsOptional()
  expiry_year?: string;

  @IsString()
  @IsOptional()
  card_type?: string;

  @IsString()
  @IsOptional()
  issuer_country?: string;

  @IsString()
  @IsOptional()
  issuer_name?: string;
}

export class PaymentMethod {
  @IsString()
  @IsNotEmpty()
  type: string;

  @IsString()
  @IsNotEmpty()
  id: string;

  @IsBoolean()
  saved: boolean;

  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => CardDetails)
  card?: CardDetails;

  @IsString()
  @IsOptional()
  title?: string;
}

export class PaymentObject {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  status: string;

  @IsBoolean()
  paid: boolean;

  @IsObject()
  @ValidateNested()
  @Type(() => PaymentAmount)
  amount: PaymentAmount;

  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => AuthorizationDetails)
  authorization_details?: AuthorizationDetails;

  @IsString()
  @IsNotEmpty()
  created_at: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  expires_at?: string;

  @IsObject()
  metadata: Record<string, any>;

  @IsObject()
  @ValidateNested()
  @Type(() => PaymentMethod)
  payment_method: PaymentMethod;

  @IsBoolean()
  refundable: boolean;

  @IsBoolean()
  test: boolean;
}

export class YooMoneyNotificationDto {
  @IsString()
  @IsNotEmpty()
  type: string = 'notification';

  @IsEnum(YooMoneyEventType)
  @IsNotEmpty()
  event: YooMoneyEventType;

  @IsObject()
  @ValidateNested()
  @Type(() => PaymentObject)
  object: PaymentObject;
}
