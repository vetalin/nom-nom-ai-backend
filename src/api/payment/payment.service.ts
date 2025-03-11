import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { YooCheckout, ICreatePayment } from '@a2seven/yoo-checkout';
import { v4 as uuidv4 } from 'uuid';
import { PaymentEntity, PaymentStatus, PaymentType } from './payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UserEntity, UserRole } from '../user/user.entity';
import { addMonths } from 'date-fns';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly yooCheckout: YooCheckout;
  private readonly premiumMonthlyPrice: number;

  constructor(
    @InjectRepository(PaymentEntity)
    private readonly paymentRepository: Repository<PaymentEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly configService: ConfigService,
  ) {
    // Инициализация YooCheckout клиента
    const shopId = this.configService.get<string>('YOOMONEY_SHOP_ID');
    const secretKey = this.configService.get<string>('YOOMONEY_SECRET_KEY');

    this.yooCheckout = new YooCheckout({ shopId, secretKey });

    // Получение цены на ежемесячную подписку из конфигурации
    this.premiumMonthlyPrice = parseFloat(
      this.configService.get<string>('PREMIUM_MONTHLY_PRICE', '299'),
    );
  }

  /**
   * Создание платежа для подписки на премиум-тариф
   */
  async createPayment(
    userId: string,
    createPaymentDto: CreatePaymentDto,
  ): Promise<PaymentEntity> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    // Сборка параметров для создания платежа
    const amount = this.getPriceByType(createPaymentDto.type);
    const idempotenceKey = uuidv4();
    const description =
      createPaymentDto.description ||
      this.getDescriptionByType(createPaymentDto.type);

    // Создание платежа в YooMoney
    const createPaymentPayload: ICreatePayment = {
      amount: {
        value: amount.toFixed(2),
        currency: 'RUB',
      },
      payment_method_data: {
        type: 'bank_card',
      },
      confirmation: {
        type: 'redirect',
        return_url:
          createPaymentDto.returnUrl ||
          this.configService.get<string>('PAYMENT_RETURN_URL'),
      },
      description,
      metadata: {
        userId,
        paymentType: createPaymentDto.type,
      },
    };

    try {
      // Создание платежа в YooMoney
      const payment = await this.yooCheckout.createPayment(
        createPaymentPayload,
        idempotenceKey,
      );

      // Создание записи о платеже в нашей БД
      const paymentEntity = this.paymentRepository.create({
        userId,
        paymentId: payment.id,
        status: payment.status as PaymentStatus,
        amount,
        type: createPaymentDto.type,
        description,
        paymentUrl: payment.confirmation.confirmation_url,
        metadata: payment.metadata,
      });

      return this.paymentRepository.save(paymentEntity);
    } catch (error) {
      this.logger.error(
        `Ошибка при создании платежа: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Получение платежа по ID
   */
  async getPaymentById(id: string): Promise<PaymentEntity> {
    const payment = await this.paymentRepository.findOne({ where: { id } });

    if (!payment) {
      throw new NotFoundException('Платеж не найден');
    }

    return payment;
  }

  /**
   * Получение всех платежей пользователя
   */
  async getUserPayments(userId: string): Promise<PaymentEntity[]> {
    return this.paymentRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Обработка уведомления от YooMoney
   */
  async processPaymentNotification(notification: any): Promise<void> {
    const { object } = notification;

    if (!object || !object.id) {
      this.logger.error('Некорректное уведомление о платеже');
      return;
    }

    try {
      // Получаем информацию о платеже из YooMoney
      const paymentInfo = await this.yooCheckout.getPayment(object.id);

      // Находим платеж в нашей БД
      const payment = await this.paymentRepository.findOne({
        where: { paymentId: object.id },
      });

      if (!payment) {
        this.logger.error(`Платеж с ID ${object.id} не найден в базе данных`);
        return;
      }

      // Обновляем статус платежа
      payment.status = paymentInfo.status as PaymentStatus;

      // Если платеж успешно оплачен, устанавливаем дату оплаты
      if (payment.status === PaymentStatus.SUCCEEDED) {
        payment.paidAt = new Date();

        // Активируем премиум-подписку для пользователя
        await this.activatePremiumSubscription(payment.userId, payment.type);
      }

      // Сохраняем обновленный платеж
      await this.paymentRepository.save(payment);
    } catch (error) {
      this.logger.error(
        `Ошибка при обработке уведомления о платеже: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Активация премиум-подписки для пользователя
   */
  private async activatePremiumSubscription(
    userId: string,
    paymentType: PaymentType,
  ): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      this.logger.error(`Пользователь с ID ${userId} не найден`);
      return;
    }

    user.role = UserRole.PREMIUM;

    // Устанавливаем срок подписки в зависимости от типа платежа
    if (paymentType === PaymentType.PREMIUM_MONTHLY) {
      // Если у пользователя уже есть активная подписка, продлеваем её
      if (
        user.subscriptionExpiresAt &&
        user.subscriptionExpiresAt > new Date()
      ) {
        user.subscriptionExpiresAt = addMonths(user.subscriptionExpiresAt, 1);
      } else {
        // Иначе устанавливаем новую дату истечения
        user.subscriptionExpiresAt = addMonths(new Date(), 1);
      }
    }

    await this.userRepository.save(user);
    this.logger.log(
      `Премиум-подписка активирована для пользователя ${userId} до ${user.subscriptionExpiresAt}`,
    );
  }

  /**
   * Получение цены по типу платежа
   */
  private getPriceByType(type: PaymentType): number {
    switch (type) {
      case PaymentType.PREMIUM_MONTHLY:
        return this.premiumMonthlyPrice;
      default:
        return this.premiumMonthlyPrice;
    }
  }

  /**
   * Получение описания платежа по типу
   */
  private getDescriptionByType(type: PaymentType): string {
    switch (type) {
      case PaymentType.PREMIUM_MONTHLY:
        return 'Оплата ежемесячной подписки на премиум-тариф';
      default:
        return 'Оплата в сервисе NomNom';
    }
  }
}
