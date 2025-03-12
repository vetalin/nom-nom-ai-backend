import {
  Controller,
  Get,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { User } from '../../decorators/user/user.decorator';
import { SubscriptionInfoDto } from './dto/subscription-info.dto';

@Controller('subscription')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  /**
   * Получение информации о подписке пользователя
   */
  @Get()
  @UseGuards(JwtAuthGuard)
  async getSubscriptionInfo(
    @User('userId') userId: string,
  ): Promise<SubscriptionInfoDto> {
    return this.subscriptionService.getSubscriptionInfo(userId);
  }

  /**
   * Включение автопродления подписки
   */
  @Post('enable-auto-renewal')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async enableAutoRenewal(
    @User('userId') userId: string,
  ): Promise<{ success: boolean }> {
    await this.subscriptionService.enableAutoRenewal(userId);
    return { success: true };
  }

  /**
   * Отключение автопродления подписки
   */
  @Post('disable-auto-renewal')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async disableAutoRenewal(
    @User('userId') userId: string,
  ): Promise<{ success: boolean }> {
    await this.subscriptionService.disableAutoRenewal(userId);
    return { success: true };
  }

  /**
   * Отмена подписки
   */
  @Post('cancel')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async cancelSubscription(
    @User('userId') userId: string,
  ): Promise<{ success: boolean }> {
    await this.subscriptionService.cancelSubscription(userId);
    return { success: true };
  }
}
