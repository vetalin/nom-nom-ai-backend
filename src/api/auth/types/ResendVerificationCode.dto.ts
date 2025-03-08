import { IsEmail, IsNotEmpty } from 'class-validator';

export class ResendVerificationCodeDto {
  @IsEmail({}, { message: 'Некорректный email' })
  @IsNotEmpty({ message: 'Email обязателен' })
  email: string;
}
