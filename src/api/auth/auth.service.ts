import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { comparePassword } from '../../utils/passwords';
import { LoginRequestDto } from './types/LoginRequest.dto';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private userService: UserService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userService.findUser(email);
    if (!user) {
      return null;
    }
    const passwordIsValid = await comparePassword(pass, user.password);
    if (!passwordIsValid) {
      return null;
    }
    const { password, ...result } = user;
    return result;
  }

  async login(loginRequest: LoginRequestDto) {
    const user = await this.validateUser(
      loginRequest.email,
      loginRequest.password,
    );

    if (!user) {
      throw new BadRequestException({
        message: 'Invalid email or password',
        key: 'invalid_credentials',
      });
    }

    const payload = { username: user.email, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}
