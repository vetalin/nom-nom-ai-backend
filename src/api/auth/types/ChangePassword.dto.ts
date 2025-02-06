import { IsString, IsStrongPassword } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsStrongPassword({
    minLength: 8,
    minNumbers: 1,
    minLowercase: 0,
    minSymbols: 0,
    minUppercase: 0,
  })
  newPassword: string;
}
