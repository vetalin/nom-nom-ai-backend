import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserEntity, UserRole } from '../user/user.entity';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  /**
   * Задание для проверки и обновления истекших подписок
   * Запускается каждый день в 00:00
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async checkExpiredSubscriptions(): Promise<void> {
    this.logger.log('Проверка истекших подписок...');

    // Находим пользователей с истекшей подпиской
    const expiredUsers = await this.userRepository.find({
      where: {
        role: UserRole.PREMIUM,
        subscriptionExpiresAt: LessThan(new Date()),
      },
    });

    if (expiredUsers.length === 0) {
      this.logger.log('Истекших подписок не найдено');
      return;
    }

    this.logger.log(
      `Найдено ${expiredUsers.length} истекших подписок. Деактивация...`,
    );

    // Обновляем роль пользователей на FREE
    for (const user of expiredUsers) {
      user.role = UserRole.FREE;
      await this.userRepository.save(user);
      this.logger.log(`Подписка деактивирована для пользователя ${user.id}`);
    }

    this.logger.log('Проверка истекших подписок завершена');
  }
}
