import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { UserRepositoryProvider } from '@constants/repositoriesProviders';
import { Repository } from 'typeorm';
import { UserEntity } from './user.entity';
import { RegisterRequestDto } from './types/RegisterRequest.dto';
import { hashPassword } from '@utils/passwords';
import { TelegramAuthRequestDto } from '../auth/types/TelegramAuthRequest.dto';

@Injectable()
export class UserService {
  constructor(
    @Inject(UserRepositoryProvider)
    private userRepository: Repository<UserEntity>,
  ) {}

  async findUser(email: string) {
    return this.userRepository.findOneBy({ email });
  }

  async findById(id: string) {
    return this.userRepository.findOneBy({ id });
  }

  async createUser(
    registerRequestDto: RegisterRequestDto,
  ): Promise<UserEntity> {
    const existingUser = await this.findUser(registerRequestDto.email);
    if (existingUser) {
      throw new BadRequestException({
        message: 'User with this email already exists',
        key: 'email.exist',
      });
    }

    const user = await this.createUserEntity(
      registerRequestDto.email,
      registerRequestDto.password,
    );
    return this.userRepository.save(user);
  }

  createTelegramUser(telegramAuthRequestDto: TelegramAuthRequestDto) {
    const user = new UserEntity();
    user.telegramId = telegramAuthRequestDto.id;
    user.username = telegramAuthRequestDto.username;
    user.firstName = telegramAuthRequestDto.first_name;
    user.lastName = telegramAuthRequestDto.last_name;
    user.photoUrl = telegramAuthRequestDto.photo_url;
    return this.userRepository.save(user);
  }

  async ensureTelegramUser(telegramAuthRequestDto: TelegramAuthRequestDto) {
    const user = await this.userRepository.findOne({
      where: { telegramId: telegramAuthRequestDto.id },
    });

    if (user) {
      return user;
    }

    return this.createTelegramUser(telegramAuthRequestDto);
  }

  private async createUserEntity(email: string, password: string) {
    const user = new UserEntity();
    user.email = email;
    user.password = await hashPassword(password);
    return user;
  }

  async updateUser(
    userId: string,
    updateData: Partial<UserEntity>,
  ): Promise<UserEntity> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new BadRequestException({
        message: 'User not found',
        key: 'user_not_found',
      });
    }

    Object.assign(user, updateData);
    return this.userRepository.save(user);
  }

  async findUserByResetToken(token: string): Promise<UserEntity | null> {
    return this.userRepository.findOne({
      where: { resetPasswordToken: token },
    });
  }
}
