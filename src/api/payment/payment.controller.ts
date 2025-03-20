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
}
