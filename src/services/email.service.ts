import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { emailTemplate } from './email.template';

export interface SendEmailOptions {
  to: string;
  subject: string;
  content: string;
}

interface EmailTemplateData {
  title: string;
  header: string;
  mainText: string;
  code?: string;
  buttonLink?: string;
  buttonText?: string;
  additionalText?: string;
}

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    const user = this.configService.get<string>('SMTP_USER');
    if (!user) {
      throw new Error('SMTP_USER не настроен в конфигурации');
    }

    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.yandex.ru'),
      port: this.configService.get<number>('SMTP_PORT', 465),
      secure: true,
      auth: {
        user,
        pass: this.configService.get<string>('SMTP_PASSWORD'),
      },
    });

    // Проверяем соединение при старте
    this.transporter.verify((error, success) => {
      if (error) {
        console.error('Ошибка при проверке SMTP соединения:', error);
      } else {
        console.log('SMTP сервер готов к отправке писем');
      }
    });
  }

  private compileTemplate(template: string, data: EmailTemplateData): string {
    let result = template;
    Object.entries(data).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(regex, value || '');
    });

    // Обработка условных блоков
    ['code', 'buttonLink', 'additionalText'].forEach((key) => {
      const regex = new RegExp(`{{#if ${key}}}([\\s\\S]*?){{/if}}`, 'g');
      result = result.replace(regex, (match, content) => {
        return data[key] ? content : '';
      });
    });

    return result;
  }

  async sendVerificationCode(email: string, code: string): Promise<boolean> {
    const templateData: EmailTemplateData = {
      title: 'Подтверждение email - Nom-Nom AI',
      header: 'Подтверждение email',
      mainText:
        'Для подтверждения вашего email-адреса, пожалуйста, используйте следующий код:',
      code: code,
    };

    return this.sendEmail({
      to: email,
      subject: 'Подтверждение email',
      content: this.compileTemplate(emailTemplate, templateData),
    });
  }

  async sendSubscriptionEmail(
    email: string,
    expiryDate: string,
    thankYouText: string,
  ): Promise<boolean> {
    const profileLink = `${this.configService.get<string>(
      'FRONTEND_URL',
    )}/profile`;

    const templateData: EmailTemplateData = {
      title: 'Подписка оформлена - Nom-Nom AI',
      header: 'Подписка успешно оформлена!',
      mainText: `Благодарим за оформление премиум-подписки! Теперь вам доступны все возможности нашего сервиса.\n\nВаша подписка активна до: ${expiryDate}`,
      buttonLink: profileLink,
      buttonText: 'Перейти в личный кабинет',
      additionalText: `${thankYouText}\n\nЕсли у вас возникли вопросы, вы всегда можете обратиться в нашу службу поддержки.`,
    };

    return this.sendEmail({
      to: email,
      subject: 'Подписка оформлена - Nom-Nom AI',
      content: this.compileTemplate(emailTemplate, templateData),
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    const resetLink = `${this.configService.get<string>(
      'FRONTEND_URL',
    )}/reset-password?token=${token}`;

    const templateData: EmailTemplateData = {
      title: 'Сброс пароля - Nom-Nom AI',
      header: 'Сброс пароля',
      mainText:
        'Вы запросили сброс пароля. Для создания нового пароля, пожалуйста, нажмите на кнопку ниже:',
      buttonLink: resetLink,
      buttonText: 'Сбросить пароль',
      additionalText: 'Ссылка действительна в течение 1 часа.',
    };

    return this.sendEmail({
      to: email,
      subject: 'Сброс пароля',
      content: this.compileTemplate(emailTemplate, templateData),
    });
  }

  async sendPaymentFailureEmail(
    email: string,
    failureText: string,
  ): Promise<boolean> {
    const profileLink = `${this.configService.get<string>(
      'FRONTEND_URL',
    )}/profile`;

    const templateData: EmailTemplateData = {
      title: 'Информация о подписке - Nom-Nom AI',
      header: 'Проблема с оплатой подписки',
      mainText: failureText,
      buttonLink: profileLink,
      buttonText: 'Перейти в личный кабинет',
      additionalText:
        'Если у вас возникли вопросы или вам нужна помощь, пожалуйста, свяжитесь с нашей службой поддержки.',
    };

    return this.sendEmail({
      to: email,
      subject: 'Информация о подписке в сервисе Nom-Nom AI',
      content: this.compileTemplate(emailTemplate, templateData),
    });
  }

  private async sendEmail(options: SendEmailOptions): Promise<boolean> {
    try {
      const mailOptions = {
        from: this.configService.get<string>('SMTP_FROM_EMAIL'),
        to: options.to,
        subject: options.subject,
        html: options.content,
      };

      await this.transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Ошибка при отправке email:', error);
      return false;
    }
  }
}
