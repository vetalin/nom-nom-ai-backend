import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRepositoryProvider } from '@constants/repositoriesProviders';
import { Repository, DataSource } from 'typeorm';
import { UserEntity } from './user.entity';
import { RegisterRequestDto } from './types/RegisterRequest.dto';
import { hashPassword } from '@utils/passwords';
import { TelegramAuthRequestDto } from '../auth/types/TelegramAuthRequest.dto';
import { LoggerService } from '@app/services/logger.service';

@Injectable()
export class UserService {
  constructor(
    @Inject(UserRepositoryProvider)
    private userRepository: Repository<UserEntity>,
    private logger: LoggerService,
    private dataSource: DataSource,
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
        key: 'email_exist',
      });
    }

    const user = await this.createUserEntity(
      registerRequestDto.email,
      registerRequestDto.password,
      registerRequestDto.isEmailVerified,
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

  private async createUserEntity(
    email: string,
    password: string,
    isEmailVerified: boolean,
  ) {
    const user = new UserEntity();
    user.email = email;
    user.password = await hashPassword(password);
    user.isEmailVerified = isEmailVerified;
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

  async deleteUser(userId: string): Promise<void> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found',
        key: 'user_not_found',
      });
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.query(
        'DELETE FROM payment WHERE "userId" = $1',
        [userId],
      );

      await queryRunner.manager.remove(user);

      await queryRunner.commitTransaction();

      this.logger.log(`User account deleted: ${userId}`, 'UserService', {
        userEmail: user.email,
        action: 'delete_account',
      });
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to delete user: ${error.message}`,
        error.stack,
        'UserService',
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
