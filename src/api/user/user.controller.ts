import { Body, Controller, Post, ValidationPipe } from '@nestjs/common';
import { UserService } from './user.service';
import { RegisterRequestDto } from './types/RegisterRequest.dto';
import { RegisterResponseDto } from './types/RegisterResponse.dto';

@Controller('user')
export class UserController {
  constructor(private userService: UserService) {}

  @Post('register')
  async register(@Body(new ValidationPipe()) body: RegisterRequestDto) {
    const user = await this.userService.register(body);
    const registerResponseDto = new RegisterResponseDto();
    registerResponseDto.userId = user.id;
    return registerResponseDto;
  }
}
