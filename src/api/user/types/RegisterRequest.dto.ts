import {
  IsEmail,
  IsStrongPassword,
  IsOptional,
  IsBoolean,
} from 'class-validator';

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
  @IsOptional()
  username?: string;
  @IsOptional()
  photoUrl?: string;
  @IsOptional()
  @IsBoolean()
  isEmailVerified?: boolean;
}
