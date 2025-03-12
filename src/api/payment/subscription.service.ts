import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserEntity, UserRole } from '../user/user.entity';
import { PaymentEntity, PaymentStatus } from './payment.entity';
import { PaymentService } from './payment.service';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(PaymentEntity)
    private readonly paymentRepository: Repository<PaymentEntity>,
    private readonly paymentService: PaymentService,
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

  /**
   * Задание для проверки платежей в статусе pending
   * Запускается каждые 15 минут
   */
  @Cron('0 */15 * * * *')
  async checkPendingPayments(): Promise<void> {
    this.logger.log('Проверка платежей в статусе pending...');

    // Находим платежи в статусе pending, созданные более 5 минут назад
    const fiveMinutesAgo = new Date();
    fiveMinutesAgo.setMinutes(fiveMinutesAgo.getMinutes() - 5);

    const pendingPayments = await this.paymentRepository.find({
      where: {
        status: PaymentStatus.PENDING,
        createdAt: LessThan(fiveMinutesAgo),
      },
    });

    if (pendingPayments.length === 0) {
      this.logger.log('Платежей в статусе pending не найдено');
      return;
    }

    this.logger.log(
      `Найдено ${pendingPayments.length} платежей в статусе pending. Проверка статусов...`,
    );

    // Проверяем статус каждого платежа через API
    for (const payment of pendingPayments) {
      try {
        await this.paymentService.checkPaymentStatus(payment.paymentId);
        this.logger.log(`Статус платежа ${payment.paymentId} проверен`);
      } catch (error) {
        this.logger.error(
          `Ошибка при проверке статуса платежа ${payment.paymentId}: ${error.message}`,
        );
      }
    }

    this.logger.log('Проверка платежей в статусе pending завершена');
  }
}
