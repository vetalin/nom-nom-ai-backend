import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, Not, IsNull } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserEntity, UserRole } from '../user/user.entity';
import { PaymentEntity, PaymentStatus, PaymentType } from './payment.entity';
import { PaymentService } from './payment.service';
import { SubscriptionInfoDto } from './dto/subscription-info.dto';
import { addDays } from 'date-fns';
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
   * Task for checking and updating expired subscriptions
   * Runs every day at 00:00
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async checkExpiredSubscriptions(): Promise<void> {
    this.logger.log('Checking expired subscriptions...');

    // Find users with expired subscription
    const expiredUsers = await this.userRepository.find({
      where: {
        role: UserRole.PREMIUM,
        subscriptionExpiresAt: LessThan(new Date()),
      },
    });

    if (expiredUsers.length === 0) {
      this.logger.log('No expired subscriptions found');
      return;
    }

    this.logger.log(
      `Found ${expiredUsers.length} expired subscriptions. Deactivating...`,
    );

    // Update user roles to FREE
    for (const user of expiredUsers) {
      user.role = UserRole.FREE;
      await this.userRepository.save(user);
      this.logger.log(`Subscription deactivated for user ${user.id}`);
    }

    this.logger.log('Subscription check completed');
  }

  /**
   * Task for checking payments in pending status
   * Runs every 15 minutes
   */
  @Cron('0 */15 * * * *')
  async checkPendingPayments(): Promise<void> {
    this.logger.log('Checking payments in pending status...');

    // Find payments in pending status created more than 5 minutes ago
    const fiveMinutesAgo = new Date();
    fiveMinutesAgo.setMinutes(fiveMinutesAgo.getMinutes() - 5);

    const pendingPayments = await this.paymentRepository.find({
      where: {
        status: PaymentStatus.PENDING,
        createdAt: LessThan(fiveMinutesAgo),
      },
    });

    if (pendingPayments.length === 0) {
      this.logger.log('No payments in pending status found');
      return;
    }

    this.logger.log(
      `Found ${pendingPayments.length} payments in pending status. Checking statuses...`,
    );

    // Check status for each payment via API
    for (const payment of pendingPayments) {
      try {
        await this.paymentService.checkPaymentStatus(payment.paymentId);
        this.logger.log(`Payment status ${payment.paymentId} checked`);
      } catch (error) {
        this.logger.error(
          `Error checking payment status ${payment.paymentId}: ${error.message}`,
        );
      }
    }

    this.logger.log('Pending payments check completed');
  }

  /**
   * Getting user subscription information
   */
  async getSubscriptionInfo(userId: string): Promise<SubscriptionInfoDto> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPremium = user.role === UserRole.PREMIUM;
    const premiumMonthlyPrice = this.paymentService.getPremiumMonthlyPrice();

    // Determine next payment date
    let nextPaymentDate = user.nextPaymentDate;
    if (!nextPaymentDate && isPremium && user.subscriptionExpiresAt) {
      // If next payment date is not set, but subscription end date exists,
      // set next payment date 3 days before subscription expires
      nextPaymentDate = addDays(user.subscriptionExpiresAt, -3);

      // Save next payment date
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
   * Disable auto-renewal subscription
   */
  async disableAutoRenewal(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.autoRenewalEnabled = false;
    await this.userRepository.save(user);
    this.logger.log(`Auto-renewal disabled for user ${userId}`);
  }

  /**
   * Enable auto-renewal subscription
   */
  async enableAutoRenewal(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.paymentMethodId) {
      throw new Error('No saved payment method for auto-renewal');
    }

    user.autoRenewalEnabled = true;

    // If the user has an active subscription, set next payment date
    if (user.role === UserRole.PREMIUM && user.subscriptionExpiresAt) {
      user.nextPaymentDate = addDays(user.subscriptionExpiresAt, -3);
    }

    await this.userRepository.save(user);
    this.logger.log(`Auto-renewal enabled for user ${userId}`);
  }

  /**
   * Cancel subscription (deactivate premium status)
   */
  async cancelSubscription(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Disable only auto-renewal, but keep premium status until the end of the paid period
    user.autoRenewalEnabled = false;
    user.nextPaymentDate = null;

    await this.userRepository.save(user);
    this.logger.log(
      `Auto-renewal disabled for user ${userId}. Premium status will remain until ${user.subscriptionExpiresAt}`,
    );
  }

  /**
   * Task for automatic subscription renewal
   * Runs every day at 01:00
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async processAutoRenewals(): Promise<void> {
    this.logger.log('Starting automatic subscription renewal...');

    // Find users with enabled auto-renewal whose next payment date has arrived
    const usersToRenew = await this.userRepository.find({
      where: {
        autoRenewalEnabled: true,
        paymentMethodId: Not(IsNull()),
        nextPaymentDate: LessThan(new Date()),
      },
    });

    this.logger.log(
      `Looking for users with enabled auto-renewal and next payment date before ${new Date().toISOString()}`,
    );

    if (usersToRenew.length === 0) {
      this.logger.log('No subscriptions for automatic renewal');
      return;
    }

    this.logger.log(`Found ${usersToRenew.length} subscriptions to renew:`);

    for (const user of usersToRenew) {
      this.logger.log(
        `- User ${user.id} (${user.email}): ` +
          `Next payment date: ${
            user.nextPaymentDate?.toISOString() || 'not set'
          }, ` +
          `Payment method: ${user.paymentMethodId || 'not set'}`,
      );

      try {
        await this.createRecurringPayment(user.id);
        this.logger.log(
          `✅ Automatic renewal for user ${user.id} completed successfully`,
        );
      } catch (error) {
        this.logger.error(
          `❌ Error during automatic renewal for user ${user.id}`,
          error,
        );
      }
    }

    this.logger.log('Automatic renewal processing completed');
  }

  /**
   * Create recurring payment for auto-renewal
   */
  private async createRecurringPayment(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user || !user.paymentMethodId) {
      throw new Error('User not found or no saved payment method');
    }

    // Create payment using saved payment method
    await this.paymentService.createRecurringPayment(
      userId,
      PaymentType.PREMIUM_MONTHLY,
      user.paymentMethodId,
    );
  }
}
