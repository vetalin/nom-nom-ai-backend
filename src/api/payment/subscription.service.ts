import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, Not, IsNull } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserEntity, UserRole } from '../user/user.entity';
import { PaymentEntity, PaymentStatus, PaymentType } from './payment.entity';
import { PaymentService } from './payment.service';
import { SubscriptionInfoDto } from './dto/subscription-info.dto';
import { addDays, addMonths } from 'date-fns';
import { LoggerService } from '../../services/logger.service';

@Injectable()
export class SubscriptionService {
  private readonly logger: LoggerService;

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(PaymentEntity)
    private readonly paymentRepository: Repository<PaymentEntity>,
    private readonly paymentService: PaymentService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('SubscriptionService');
  }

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

  /**
   * Получение информации о подписке пользователя
   */
  async getSubscriptionInfo(userId: string): Promise<SubscriptionInfoDto> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    const isPremium = user.role === UserRole.PREMIUM;
    const premiumMonthlyPrice = this.paymentService.getPremiumMonthlyPrice();

    // Определяем дату следующего платежа
    let nextPaymentDate = user.nextPaymentDate;
    if (!nextPaymentDate && isPremium && user.subscriptionExpiresAt) {
      // Если дата следующего платежа не установлена, но есть дата окончания подписки,
      // устанавливаем дату следующего платежа за 3 дня до окончания подписки
      nextPaymentDate = addDays(user.subscriptionExpiresAt, -3);

      // Сохраняем дату следующего платежа
      user.nextPaymentDate = nextPaymentDate;
      await this.userRepository.save(user);
    }

    return {
      isActive: isPremium,
      type: PaymentType.PREMIUM_MONTHLY,
      expiresAt: user.subscriptionExpiresAt || null,
      nextPaymentDate: user.autoRenewalEnabled ? nextPaymentDate : null,
      nextPaymentAmount: premiumMonthlyPrice,
      hasPaymentMethod: !!user.paymentMethodId,
      paymentMethodInfo: user.paymentMethodInfo || undefined,
    };
  }

  /**
   * Отключение автопродления подписки
   */
  async disableAutoRenewal(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    user.autoRenewalEnabled = false;
    await this.userRepository.save(user);
    this.logger.log(`Автопродление отключено для пользователя ${userId}`);
  }

  /**
   * Включение автопродления подписки
   */
  async enableAutoRenewal(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    if (!user.paymentMethodId) {
      throw new Error('Нет сохраненного метода оплаты для автопродления');
    }

    user.autoRenewalEnabled = true;

    // Если у пользователя есть активная подписка, устанавливаем дату следующего платежа
    if (user.role === UserRole.PREMIUM && user.subscriptionExpiresAt) {
      user.nextPaymentDate = addDays(user.subscriptionExpiresAt, -3);
    }

    await this.userRepository.save(user);
    this.logger.log(`Автопродление включено для пользователя ${userId}`);
  }

  /**
   * Отмена подписки (деактивация премиум-статуса)
   */
  async cancelSubscription(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    // Отключаем только автопродление, но сохраняем премиум-статус до окончания оплаченного периода
    user.autoRenewalEnabled = false;
    user.nextPaymentDate = null;

    await this.userRepository.save(user);
    this.logger.log(
      `Автопродление отключено для пользователя ${userId}. Премиум-статус сохранится до ${user.subscriptionExpiresAt}`,
    );
  }

  /**
   * Задание для автоматического продления подписок
   * Запускается каждый день в 01:00
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async processAutoRenewals(): Promise<void> {
    this.logger.log('Запуск автоматического продления подписок...');

    // Находим пользователей с включенным автопродлением, у которых дата следующего платежа наступила
    const usersToRenew = await this.userRepository.find({
      where: {
        autoRenewalEnabled: true,
        paymentMethodId: Not(IsNull()),
        nextPaymentDate: LessThan(new Date()),
      },
    });

    this.logger.log(
      `Поиск пользователей с включенным автопродлением и датой следующего платежа до ${new Date().toISOString()}`,
    );

    if (usersToRenew.length === 0) {
      this.logger.log('Нет подписок для автоматического продления');
      return;
    }

    this.logger.log(`Найдено ${usersToRenew.length} подписок для продления:`);

    for (const user of usersToRenew) {
      this.logger.log(
        `- Пользователь ${user.id} (${user.email}): ` +
          `Дата следующего платежа: ${
            user.nextPaymentDate?.toISOString() || 'не установлена'
          }, ` +
          `Метод оплаты: ${user.paymentMethodId || 'не установлен'}`,
      );

      try {
        await this.createRecurringPayment(user.id);
        this.logger.log(
          `✅ Автоматическое продление для пользователя ${user.id} успешно выполнено`,
        );
      } catch (error) {
        this.logger.error(
          `❌ Ошибка при автоматическом продлении для пользователя ${user.id}: ${error.message}`,
        );
      }
    }

    this.logger.log('Обработка автоматических продлений завершена');
  }

  /**
   * Создание повторяющегося платежа для автопродления
   */
  private async createRecurringPayment(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user || !user.paymentMethodId) {
      throw new Error(
        'Пользователь не найден или нет сохраненного метода оплаты',
      );
    }

    // Создаем платеж с использованием сохраненного метода оплаты
    await this.paymentService.createRecurringPayment(
      userId,
      PaymentType.PREMIUM_MONTHLY,
      user.paymentMethodId,
    );

    // Обновляем дату следующего платежа
    if (user.subscriptionExpiresAt) {
      const newExpiryDate = addMonths(user.subscriptionExpiresAt, 1);
      user.nextPaymentDate = addDays(newExpiryDate, -3);
      await this.userRepository.save(user);
    }
  }

  /**
   * Тестовое выполнение автопродления для конкретного пользователя
   * Для тестирования в dev-режиме
   */
  async testAutoRenewalForUser(userId: string): Promise<boolean> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      this.logger.error(`Пользователь с ID ${userId} не найден`);
      return false;
    }

    if (!user.paymentMethodId) {
      this.logger.error(
        `У пользователя ${userId} нет сохраненного метода оплаты`,
      );
      return false;
    }

    try {
      // Создаем повторяющийся платеж и обрабатываем его сразу
      const payment = await this.paymentService.createRecurringPayment(
        userId,
        PaymentType.PREMIUM_MONTHLY,
        user.paymentMethodId,
      );

      // Автоматически подтверждаем платеж для тестирования
      // await this.paymentService.simulatePaymentNotification(payment.paymentId);

      // Обновляем дату следующего платежа
      if (user.subscriptionExpiresAt) {
        const newExpiryDate = addMonths(user.subscriptionExpiresAt, 1);
        user.nextPaymentDate = addDays(newExpiryDate, -3);
        await this.userRepository.save(user);
      }

      this.logger.log(
        `Тестовое автопродление для пользователя ${userId} успешно выполнено`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Ошибка при тестовом автопродлении для пользователя ${userId}: ${error.message}`,
        error,
      );
      return false;
    }
  }
}
