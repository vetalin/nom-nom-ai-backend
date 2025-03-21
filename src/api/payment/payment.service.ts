import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { YooCheckout, ICreatePayment } from '@a2seven/yoo-checkout';
import { v4 as uuidv4 } from 'uuid';
import { PaymentEntity, PaymentStatus, PaymentType } from './payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UserEntity, UserRole } from '../user/user.entity';
import { addMonths, addDays } from 'date-fns';
import {
  YooMoneyNotificationDto,
  YooMoneyEventType,
} from './dto/yoomoney-notification.dto';
import { TelegramService } from '../../services/telegram.service';
import { OpenAiService } from '../../services/openai.service';
import { EmailService } from '../../services/email.service';
import { LoggerService } from '../../services/logger.service';

@Injectable()
export class PaymentService {
  private readonly yooCheckout: YooCheckout;
  private readonly premiumMonthlyPrice: number;
  private readonly logger: LoggerService;

  constructor(
    @InjectRepository(PaymentEntity)
    private readonly paymentRepository: Repository<PaymentEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly configService: ConfigService,
    private readonly telegramService: TelegramService,
    private readonly openAiService: OpenAiService,
    private readonly emailService: EmailService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('PaymentService');

    // Инициализация YooCheckout клиента
    const shopId = this.configService.get<string>('YOOMONEY_SHOP_ID');
    const secretKey = this.configService.get<string>('YOOMONEY_SECRET_KEY');

    this.yooCheckout = new YooCheckout({ shopId, secretKey });

    // Получение цены на ежемесячную подписку из конфигурации
    const priceFromConfig = this.configService.get<string>(
      'PREMIUM_MONTHLY_PRICE',
      '59',
    );
    const parsedPrice = parseFloat(priceFromConfig);
    this.premiumMonthlyPrice = isNaN(parsedPrice) ? 59 : parsedPrice;
    this.logger.log(
      `Установлена цена подписки: ${this.premiumMonthlyPrice} руб.`,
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

    try {
      // Сборка параметров для создания платежа
      const amount = await this.getPriceByType(createPaymentDto.type, userId);
      this.logger.log(
        `Получена цена для пользователя ${userId}: ${amount} (тип: ${typeof amount})`,
      );

      // Проверка, что amount является числом
      if (typeof amount !== 'number' || isNaN(amount)) {
        throw new Error(`Некорректная цена: ${amount}, тип: ${typeof amount}`);
      }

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
        confirmation: {
          type: 'redirect',
          return_url:
            createPaymentDto.returnUrl ||
            this.configService.get<string>('PAYMENT_RETURN_URL'),
        },
        payment_method_data: {
          type: 'bank_card',
        },
        description,
        save_payment_method: createPaymentDto.savePaymentMethod || false,
        metadata: {
          userId,
          paymentType: createPaymentDto.type,
          savePaymentMethod: createPaymentDto.savePaymentMethod || false,
        },
        receipt: {
          customer: {
            email: user.email,
          },
          items: [
            {
              description: description,
              amount: {
                value: amount.toFixed(2),
                currency: 'RUB',
              },
              vat_code: 1,
              quantity: '1',
            },
          ],
        },
      };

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

      const savedPayment = await this.paymentRepository.save(paymentEntity);

      // Если мы в режиме разработки и включена опция автоматического подтверждения платежей,
      // имитируем успешный платеж без необходимости webhook
      if (
        process.env.NODE_ENV !== 'production' &&
        createPaymentDto.autoConfirmInDev
      ) {
        this.logger.log(
          `Режим разработки: автоматическое подтверждение платежа ${payment.id}`,
        );
        // Запускаем имитацию webhook асинхронно, чтобы не блокировать ответ
        setTimeout(() => {
          this.simulatePaymentNotification(payment.id).catch((error) => {
            this.logger.error(
              `Ошибка при автоматическом подтверждении платежа: ${error.message}`,
            );
          });
        }, 2000); // Имитируем задержку в 2 секунды
      }

      return savedPayment;
    } catch (error) {
      this.logger.error(`Ошибка при создании платежа: ${error.message}`);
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
  async processPaymentNotification(
    notification: YooMoneyNotificationDto,
  ): Promise<void> {
    const { object, event } = notification;

    this.logger.log(
      `Получено уведомление от YooMoney: ${event}, ID платежа: ${object.id}`,
    );

    try {
      // Проверяем, есть ли платеж в нашей БД
      const payment = await this.paymentRepository.findOne({
        where: { paymentId: object.id },
      });

      if (!payment) {
        this.logger.error(`Платеж с ID ${object.id} не найден в базе данных`);
        return;
      }

      this.logger.log(`Платеж ${object.id} найден в базе данных`);
      this.logger.log(`Notification: ${JSON.stringify(notification)}`);

      // Обновляем статус платежа
      payment.status = object.status as PaymentStatus;

      // Если платеж успешно оплачен, устанавливаем дату оплаты
      if (payment.status === PaymentStatus.SUCCEEDED) {
        payment.paidAt = new Date();

        // Активируем премиум-подписку для пользователя
        await this.activatePremiumSubscription(payment.userId, payment.type);

        // Если есть метод оплаты, сохраняем его для будущих автоматических платежей
        if (object.payment_method) {
          // Если был запрос на сохранение метода оплаты или метод оплаты уже сохранён
          if (
            payment.metadata?.savePaymentMethod ||
            object.payment_method?.saved
          ) {
            await this.savePaymentMethod(
              payment.userId,
              object.payment_method.id,
              object.payment_method.card
                ? `${object.payment_method.card.card_type} *${object.payment_method.card.last4}`
                : 'Сохраненный метод оплаты',
            );
          }
        }

        // Отправляем письмо об успешной оплате подписки только если это не автопродление
        if (!payment.metadata?.isRecurring) {
          this.logger.log(
            `Отправка письма о подписке пользователю ${payment.userId}`,
          );
          await this.sendSubscriptionConfirmationEmail(payment.userId);
        }
      }
      // Если платеж был отменен или не удался, и это было автопродление, нужно обработать эту ситуацию
      else if (
        (payment.status === PaymentStatus.CANCELED ||
          payment.status === PaymentStatus.FAILED) &&
        payment.metadata?.isRecurring
      ) {
        const statusText =
          payment.status === PaymentStatus.CANCELED ? 'отменен' : 'не удался';
        this.logger.log(`Автоматический платеж ${object.id} ${statusText}`);

        // Получаем пользователя
        const user = await this.userRepository.findOne({
          where: { id: payment.userId },
        });
        if (user) {
          // Можно запланировать повторную попытку списания через некоторое время
          // или отправить уведомление пользователю о проблеме с оплатой

          this.logger.log(
            `Отправка уведомления пользователю ${payment.userId} о проблеме с автопродлением`,
          );
          await this.sendPaymentFailureEmail(payment.userId);

          // Временная метка для отслеживания неудачных попыток
          const retryInfo = {
            lastFailedAttempt: new Date().toISOString(),
            reason: payment.status.toLowerCase(),
          };

          // Обновляем метаданные с информацией о неудачной попытке
          payment.metadata = {
            ...payment.metadata,
            paymentFailure: retryInfo,
          };
        }
      }

      // Если платеж ожидает подтверждения и требуется автоматическое подтверждение
      if (event === YooMoneyEventType.PAYMENT_WAITING_FOR_CAPTURE) {
        await this.capturePayment(object.id);
      }

      // Сохраняем обновленный платеж
      await this.paymentRepository.save(payment);
      this.logger.log(
        `Платеж ${object.id} обновлен, статус: ${payment.status}`,
      );

      // Отправка уведомления в Telegram о статусе платежа
      await this.sendPaymentNotificationToTelegram(payment, payment.status);
    } catch (error) {
      this.logger.error(
        `Ошибка при обработке уведомления о платеже: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Сохранение метода оплаты для пользователя
   */
  private async savePaymentMethod(
    userId: string,
    paymentMethodId: string,
    paymentMethodInfo: string,
  ): Promise<void> {
    try {
      const user = await this.userRepository.findOne({ where: { id: userId } });

      if (!user) {
        this.logger.error(
          `Пользователь с ID ${userId} не найден при сохранении метода оплаты`,
        );
        return;
      }

      user.paymentMethodId = paymentMethodId;
      user.paymentMethodInfo = paymentMethodInfo;
      user.autoRenewalEnabled = true;

      // Если у пользователя есть активная подписка, устанавливаем дату следующего платежа
      if (user.role === UserRole.PREMIUM && user.subscriptionExpiresAt) {
        user.nextPaymentDate = addDays(user.subscriptionExpiresAt, -3);
      }

      await this.userRepository.save(user);
      this.logger.log(
        `Метод оплаты сохранен для пользователя ${userId}: ${paymentMethodInfo}`,
      );
    } catch (error) {
      this.logger.error(
        `Ошибка при сохранении метода оплаты: ${error.message}`,
      );
    }
  }

  /**
   * Подтверждение платежа
   */
  private async capturePayment(paymentId: string): Promise<void> {
    try {
      const idempotenceKey = uuidv4();

      const payment = await this.paymentRepository.findOne({
        where: { paymentId },
      });

      if (!payment) {
        this.logger.error(
          `Платеж с ID ${paymentId} не найден в базе данных при попытке подтверждения`,
        );
        return;
      }

      const capturePayload = {
        amount: {
          value: payment.amount.toString(),
          currency: 'RUB',
        },
      };

      this.logger.log(`Подтверждение платежа ${paymentId}...`);
      const capturedPayment = await this.yooCheckout.capturePayment(
        paymentId,
        capturePayload,
        idempotenceKey,
      );

      // Обновляем статус платежа
      payment.status = capturedPayment.status as PaymentStatus;

      if (payment.status === PaymentStatus.SUCCEEDED) {
        payment.paidAt = new Date();

        // Если есть метод оплаты, сохраняем его для будущих автоматических платежей
        if (capturedPayment.payment_method) {
          // Если был запрос на сохранение метода оплаты или метод оплаты уже сохранён
          if (
            payment.metadata?.savePaymentMethod ||
            capturedPayment.payment_method?.saved
          ) {
            await this.savePaymentMethod(
              payment.userId,
              capturedPayment.payment_method.id,
              capturedPayment.payment_method.card
                ? `${capturedPayment.payment_method.card.card_type} *${capturedPayment.payment_method.card.last4}`
                : 'Сохраненный метод оплаты',
            );
          }
        }
      }

      await this.paymentRepository.save(payment);
      this.logger.log(
        `Платеж ${paymentId} успешно подтвержден, статус: ${payment.status}`,
      );
    } catch (error) {
      this.logger.error(
        `Ошибка при подтверждении платежа ${paymentId}: ${error.message}`,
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

    // Если у пользователя ещё нет фиксированной цены подписки, устанавливаем её
    if (!user.fixedSubscriptionPrice) {
      user.fixedSubscriptionPrice = this.premiumMonthlyPrice;
      this.logger.log(
        `Установлена фиксированная цена подписки для пользователя ${userId}: ${user.fixedSubscriptionPrice} руб.`,
      );
    }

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
  private async getPriceByType(
    type: PaymentType,
    userId?: string,
  ): Promise<number> {
    // Если userId не предоставлен, возвращаем стандартную цену
    if (!userId) {
      switch (type) {
        case PaymentType.PREMIUM_MONTHLY:
          return this.premiumMonthlyPrice;
        default:
          return this.premiumMonthlyPrice;
      }
    }

    try {
      // Проверяем, есть ли у пользователя фиксированная цена подписки
      const user = await this.userRepository.findOne({ where: { id: userId } });

      if (user && user.fixedSubscriptionPrice) {
        this.logger.log(
          `Используется фиксированная цена для пользователя ${userId}: ${user.fixedSubscriptionPrice} руб.`,
        );
        // Преобразуем значение к числовому типу
        const price = Number(user.fixedSubscriptionPrice);
        return isNaN(price) ? this.premiumMonthlyPrice : price;
      }

      switch (type) {
        case PaymentType.PREMIUM_MONTHLY:
          return this.premiumMonthlyPrice;
        default:
          return this.premiumMonthlyPrice;
      }
    } catch (error) {
      this.logger.error(
        `Ошибка при получении фиксированной цены для пользователя ${userId}: ${error.message}`,
      );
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

  /**
   * Проверка статуса платежа через API YooMoney
   */
  async checkPaymentStatus(paymentId: string): Promise<void> {
    try {
      // Получаем текущий платеж из нашей БД
      const payment = await this.paymentRepository.findOne({
        where: { paymentId },
      });

      if (!payment) {
        this.logger.error(`Платеж с ID ${paymentId} не найден в базе данных`);
        return;
      }

      // Запрашиваем актуальную информацию о платеже из YooMoney
      const paymentInfo = await this.yooCheckout.getPayment(paymentId);

      // Если статус не изменился, выходим
      if (payment.status === paymentInfo.status) {
        this.logger.log(
          `Статус платежа ${paymentId} не изменился: ${payment.status}`,
        );
        return;
      }

      // Обновляем статус платежа
      payment.status = paymentInfo.status as PaymentStatus;
      this.logger.log(
        `Статус платежа ${paymentId} обновлен на ${payment.status}`,
      );

      // Если платеж успешно оплачен, устанавливаем дату оплаты
      if (payment.status === PaymentStatus.SUCCEEDED) {
        payment.paidAt = new Date();

        // Активируем премиум-подписку для пользователя
        await this.activatePremiumSubscription(payment.userId, payment.type);
      }

      // Если платеж ожидает подтверждения, подтверждаем его
      if (payment.status === PaymentStatus.WAITING_FOR_CAPTURE) {
        await this.capturePayment(paymentId);
        return; // Возвращаемся, так как capturePayment сам сохраняет обновленный платеж
      }

      // Сохраняем обновленный платеж
      await this.paymentRepository.save(payment);

      // Отправка уведомления в Telegram о статусе платежа
      await this.sendPaymentNotificationToTelegram(payment, payment.status);
    } catch (error) {
      this.logger.error(
        `Ошибка при проверке статуса платежа ${paymentId}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Возвращает репозиторий пользователей
   */
  getUserRepository(): Repository<UserEntity> {
    return this.userRepository;
  }

  /**
   * Возвращает репозиторий платежей
   */
  getPaymentRepository(): Repository<PaymentEntity> {
    return this.paymentRepository;
  }

  /**
   * Получение цены подписки
   */
  getPremiumMonthlyPrice(): number {
    return this.premiumMonthlyPrice;
  }

  /**
   * Создание повторяющегося платежа с использованием сохраненного метода оплаты
   */
  async createRecurringPayment(
    userId: string,
    type: PaymentType,
    paymentMethodId: string,
  ): Promise<PaymentEntity> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    try {
      // Сборка параметров для создания платежа
      const amount = await this.getPriceByType(type, userId);
      this.logger.log(
        `Полученная цена для пользователя ${userId}: ${amount} (тип: ${typeof amount})`,
      );

      // Проверка, что amount является числом
      if (typeof amount !== 'number' || isNaN(amount)) {
        throw new Error(`Некорректная цена: ${amount}, тип: ${typeof amount}`);
      }

      const idempotenceKey = uuidv4();
      const description = `Автоматическое продление подписки на премиум-тариф`;

      // Создание платежа в YooMoney с использованием сохраненного метода оплаты
      const createPaymentPayload: ICreatePayment = {
        amount: {
          value: amount.toFixed(2),
          currency: 'RUB',
        },
        payment_method_id: paymentMethodId,
        description,
        metadata: {
          userId,
          paymentType: type,
          isRecurring: true,
        },
        receipt: {
          customer: {
            email: user.email,
          },
          items: [
            {
              description: description,
              amount: {
                value: amount.toFixed(2),
                currency: 'RUB',
              },
              vat_code: 1,
              quantity: '1',
            },
          ],
        },
      };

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
        type,
        description,
        metadata: {
          ...payment.metadata,
          isRecurring: true,
        },
      });

      return this.paymentRepository.save(paymentEntity);
    } catch (error) {
      this.logger.error(
        `Ошибка при создании повторяющегося платежа для пользователя ${userId}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Имитация уведомления от YooMoney для тестирования в dev-режиме
   */
  async simulatePaymentNotification(paymentId: string): Promise<void> {
    // Проверяем, что мы в режиме разработки
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(
        'Попытка имитации webhook в не-dev окружении. Операция отменена.',
      );
      return;
    }

    this.logger.log(`Имитация webhook для платежа ${paymentId}`);

    // Получаем платеж из БД
    const payment = await this.paymentRepository.findOne({
      where: { paymentId },
    });

    if (!payment) {
      throw new NotFoundException(`Платеж с ID ${paymentId} не найден`);
    }

    // Генерируем уникальный ID для метода оплаты
    const paymentMethodId = `pm_${uuidv4().substring(0, 8)}`;

    // Создаем имитацию уведомления от YooMoney
    const mockNotification: YooMoneyNotificationDto = {
      event: YooMoneyEventType.PAYMENT_SUCCEEDED,
      type: 'notification',
      object: {
        id: paymentId,
        status: PaymentStatus.SUCCEEDED,
        amount: {
          value: payment.amount.toString(),
          currency: 'RUB',
        },
        payment_method: {
          id: paymentMethodId,
          saved: payment.metadata?.savePaymentMethod || false,
          type: 'bank_card',
          card: {
            first6: '555555',
            last4: '4444',
            card_type: 'MasterCard',
            expiry_month: '12',
            expiry_year: '2025',
          },
        },
        metadata: payment.metadata,
        paid: true,
        created_at: new Date().toISOString(),
        refundable: false,
        test: true,
      },
    };

    // Обрабатываем имитированное уведомление
    await this.processPaymentNotification(mockNotification);
    this.logger.log(`Имитация webhook для платежа ${paymentId} завершена`);
  }

  /**
   * Отправка уведомления в Telegram о статусе платежа
   */
  private async sendPaymentNotificationToTelegram(
    payment: PaymentEntity,
    status: PaymentStatus,
  ): Promise<void> {
    try {
      const user = await this.userRepository.findOne({
        where: { id: payment.userId },
      });

      if (!user) {
        this.logger.error(`Пользователь с ID ${payment.userId} не найден`);
        return;
      }

      // Функция для экранирования специальных символов в Markdown
      const escapeMarkdown = (text: string): string => {
        if (!text) return '';
        return text
          .replace(/_/g, '\\_')
          .replace(/\*/g, '\\*')
          .replace(/\[/g, '\\[')
          .replace(/\]/g, '\\]')
          .replace(/\(/g, '\\(')
          .replace(/\)/g, '\\)')
          .replace(/~/g, '\\~')
          .replace(/`/g, '\\`')
          .replace(/>/g, '\\>')
          .replace(/#/g, '\\#')
          .replace(/\+/g, '\\+')
          .replace(/-/g, '\\-')
          .replace(/=/g, '\\=')
          .replace(/\|/g, '\\|')
          .replace(/\{/g, '\\{')
          .replace(/\}/g, '\\}')
          .replace(/\./g, '\\.');
      };

      const safeEmail = escapeMarkdown(user.email);
      const safeType = escapeMarkdown(this.getDescriptionByType(payment.type));
      const safePaymentId = escapeMarkdown(payment.paymentId);
      const safeStatus = escapeMarkdown(status);

      let message = '';

      if (status === PaymentStatus.SUCCEEDED) {
        // Генерируем поздравительный тост с помощью OpenAI
        let toast = await this.openAiService.createCompletion(
          'Сгенерируй короткий и оригинальный поздравительный тост на русском языке для человека, который только что получил уведомление о том, что кто-то оплатил премиум-подписку на сервис рецептов. Тост должен быть не более 3-4 предложений.',
        );

        // Экранируем специальные символы в тосте
        toast = escapeMarkdown(toast);

        message =
          `🎉 *Успешная оплата\!*\n\n` +
          `Пользователь: ${safeEmail}\n` +
          `Сумма: ${payment.amount} руб\\.\n` +
          `Тип: ${safeType}\n` +
          `ID платежа: ${safePaymentId}\n\n` +
          `*Тост в честь нового премиум\\-пользователя:*\n${toast}`;
      } else if (
        status === PaymentStatus.FAILED ||
        status === PaymentStatus.CANCELED
      ) {
        message =
          `❌ *Неудачная оплата*\n\n` +
          `Пользователь: ${safeEmail}\n` +
          `Сумма: ${payment.amount} руб\\.\n` +
          `Тип: ${safeType}\n` +
          `ID платежа: ${safePaymentId}\n` +
          `Статус: ${safeStatus}`;
      } else {
        // Для других статусов просто информационное сообщение
        message =
          `ℹ️ *Обновление статуса платежа*\n\n` +
          `Пользователь: ${safeEmail}\n` +
          `Сумма: ${payment.amount} руб\\.\n` +
          `Тип: ${safeType}\n` +
          `ID платежа: ${safePaymentId}\n` +
          `Статус: ${safeStatus}`;
      }

      // Используем ID чата для платежей из конфигурации
      const paymentsChatId = this.configService.get('PAYMENTS_CHAT_ID');
      await this.telegramService.createMessage(message, paymentsChatId);
      this.logger.log(`Уведомление о платеже отправлено в Telegram`);
    } catch (error) {
      this.logger.error(
        `Ошибка при отправке уведомления в Telegram: ${error.message}`,
      );
    }
  }

  /**
   * Отправка письма об успешной оплате подписки
   */
  private async sendSubscriptionConfirmationEmail(
    userId: string,
  ): Promise<void> {
    try {
      const user = await this.userRepository.findOne({ where: { id: userId } });

      if (!user) {
        this.logger.error(`Пользователь с ID ${userId} не найден`);
        return;
      }

      // Получаем креативный текст благодарности от OpenAI
      const thankYouText = await this.openAiService.createCompletion(
        'Сгенерируй короткое и душевное сообщение благодарности (1 предложение) для пользователя, который только что оформил премиум-подписку на сервис рецептов. Текст должен быть на русском языке, дружелюбным и мотивирующим.',
      );

      // Отправляем письмо с использованием специального метода для подписок
      const result = await this.emailService.sendSubscriptionEmail(
        user.email,
        user.subscriptionExpiresAt.toLocaleDateString('ru-RU'),
        thankYouText,
      );

      if (result) {
        this.logger.log(
          `Письмо об успешной оплате подписки отправлено пользователю ${userId}`,
        );
      } else {
        this.logger.error(
          `Не удалось отправить письмо о подписке пользователю ${userId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Ошибка при отправке письма о подписке: ${error.message}`,
      );
    }
  }

  /**
   * Отправка письма о неудачной попытке автопродления подписки
   */
  private async sendPaymentFailureEmail(userId: string): Promise<void> {
    try {
      const user = await this.userRepository.findOne({ where: { id: userId } });

      if (!user) {
        this.logger.error(`Пользователь с ID ${userId} не найден`);
        return;
      }

      // Получаем текст сообщения от OpenAI
      const failureText = await this.openAiService.createCompletion(
        'Сгенерируй вежливое и краткое сообщение для уведомления пользователя о том, что произошла ошибка при попытке автоматического продления подписки. Укажи, что, пользователю нужно проверить свой платежный метод. Текст должен быть на русском языке.',
      );

      // Отправляем письмо с использованием нового метода в EmailService
      const result = await this.emailService.sendPaymentFailureEmail(
        user.email,
        failureText,
      );

      if (result) {
        this.logger.log(
          `Письмо о проблеме с автопродлением отправлено пользователю ${userId}`,
        );
      } else {
        this.logger.error(
          `Не удалось отправить письмо о проблеме с автопродлением пользователю ${userId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Ошибка при отправке письма о проблеме с автопродлением: ${error.message}`,
      );
    }
  }
}
