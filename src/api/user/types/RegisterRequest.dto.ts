import { IsEmail, IsStrongPassword } from 'class-validator';

export class RegisterRequestDto {
  @IsEmail()
  email: string;
  @IsStrongPassword({
    minLength: 8,
    minNumbers: 1,
    minLowercase: 0,
    minSymbols: 0,
    minUppercase: 0,
  })
  password: string;
}
