import { IsString } from 'class-validator';

export class CheckPaymentStatusDto {
  @IsString()
  paymentId: string;
}
