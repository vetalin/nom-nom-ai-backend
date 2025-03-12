import { PaymentType } from '../payment.entity';

export class SubscriptionInfoDto {
  /**
   * Активна ли подписка
   */
  isActive: boolean;

  /**
   * Тип подписки
   */
  type: PaymentType;

  /**
   * Дата окончания подписки
   */
  expiresAt: Date | null;

  /**
   * Дата следующего списания
   */
  nextPaymentDate: Date | null;

  /**
   * Сумма следующего списания
   */
  nextPaymentAmount: number;

  /**
   * Сохранен ли метод оплаты для автоматического списания
   */
  hasPaymentMethod: boolean;

  /**
   * Информация о сохраненном методе оплаты (маскированный номер карты)
   */
  paymentMethodInfo?: string;
}
