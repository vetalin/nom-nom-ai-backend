import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PaymentService } from './payment.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentEntity, PaymentType } from './payment.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { User } from '../../decorators/user/user.decorator';
import { YooMoneyNotificationDto } from './dto/yoomoney-notification.dto';
import { SubscriptionService } from './subscription.service';

@Controller('payment')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly subscriptionService: SubscriptionService,
  ) {}

  /**
   * Создание нового платежа
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  async createPayment(
    @User('userId') userId: string,
    @Body() createPaymentDto: CreatePaymentDto,
  ): Promise<PaymentEntity> {
    return this.paymentService.createPayment(userId, createPaymentDto);
  }

  /**
   * Получение всех платежей пользователя
   */
  @Get('user')
  @UseGuards(JwtAuthGuard)
  async getUserPayments(
    @User('userId') userId: string,
  ): Promise<PaymentEntity[]> {
    return this.paymentService.getUserPayments(userId);
  }

  /**
   * Получение информации о платеже по ID
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getPaymentById(@Param('id') id: string): Promise<PaymentEntity> {
    return this.paymentService.getPaymentById(id);
  }

  /**
   * Обработка уведомлений от YooMoney
   */
  @Post('webhook')
  @HttpCode(200)
  async handlePaymentWebhook(
    @Body() notification: YooMoneyNotificationDto,
  ): Promise<{ success: boolean }> {
    await this.paymentService.processPaymentNotification(notification);
    return { success: true };
  }

  /**
   * Эндпоинт для имитации webhook от YooMoney в dev-режиме
   * Используется только в режиме разработки для тестирования
   */
  @Post('dev-webhook/:paymentId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async simulateWebhook(
    @Param('paymentId') paymentId: string,
  ): Promise<{ success: boolean }> {
    await this.paymentService.simulatePaymentNotification(paymentId);
    return { success: true };
  }

  /**
   * Тестовый эндпоинт для проверки автосписания
   * Запускает CRON-задачу по автопродлению подписок вручную
   * Только для тестирования!
   */
  @Post('test-auto-renewal')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async testAutoRenewal(): Promise<{ success: boolean }> {
    await this.subscriptionService.processAutoRenewals();
    return { success: true };
  }

  /**
   * Тестовый эндпоинт для создания платежа (для отладки)
   */
  @Post('test')
  async createTestPayment(): Promise<PaymentEntity> {
    const userId = 'test-user-id'; // Заменить на реальный ID пользователя при тестировании
    const createPaymentDto: CreatePaymentDto = {
      type: PaymentType.PREMIUM_MONTHLY,
      description: 'Тестовый платеж',
      returnUrl: 'https://nom-nom-ai.ru/payment/success',
    };

    return this.paymentService.createPayment(userId, createPaymentDto);
  }

  /**
   * Тестовый эндпоинт для настройки пользователя для тестирования автосписания
   * Устанавливает дату следующего платежа на текущую минус 1 день
   * Только для тестирования!
   */
  @Post('setup-auto-renewal-test/:userId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async setupForAutoRenewalTest(
    @Param('userId') userId: string,
  ): Promise<{ success: boolean }> {
    const userRepo = this.paymentService.getUserRepository();
    const user = await userRepo.findOne({ where: { id: userId } });

    if (!user) {
      return { success: false };
    }

    // Устанавливаем дату следующего платежа на вчерашний день
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    user.autoRenewalEnabled = true;
    user.nextPaymentDate = yesterday;

    await userRepo.save(user);

    return { success: true };
  }

  /**
   * Тестовый эндпоинт для проверки автосписания для конкретного пользователя
   * Создает и автоматически подтверждает повторяющийся платеж
   * Только для тестирования в dev-режиме!
   */
  @Post('test-renewal-for-user/:userId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async testRenewalForUser(
    @Param('userId') userId: string,
  ): Promise<{ success: boolean }> {
    const result = await this.subscriptionService.testAutoRenewalForUser(
      userId,
    );
    return { success: result };
  }
}
