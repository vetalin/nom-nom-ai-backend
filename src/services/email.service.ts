import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface SendEmailOptions {
  to: string;
  subject: string;
  content: string;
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

  async sendVerificationCode(email: string, code: string): Promise<boolean> {
    const options: SendEmailOptions = {
      to: email,
      subject: 'Код подтверждения',
      content: `Ваш код подтверждения: ${code}`,
    };

    return this.sendEmail(options);
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    const resetLink = `${this.configService.get<string>(
      'FRONTEND_URL',
    )}/reset-password?token=${token}`;
    const options: SendEmailOptions = {
      to: email,
      subject: 'Сброс пароля',
      content: `
        Для сброса пароля перейдите по ссылке: <a href="${resetLink}">сбросить пароль</a><br>
        Ссылка действительна в течение 1 часа.<br>
        Если вы не запрашивали сброс пароля, проигнорируйте это письмо.
      `,
    };

    return this.sendEmail(options);
  }

  private async sendEmail(options: SendEmailOptions): Promise<boolean> {
    try {
      const mailOptions = {
        from: this.configService.get<string>('SMTP_FROM_EMAIL'),
        to: options.to,
        subject: options.subject,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>Nom-Nom AI</h2>
            <p>${options.content}</p>
            <p>С уважением,<br>Команда Nom-Nom AI</p>
          </div>
        `,
      };

      await this.transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Ошибка при отправке email:', error);
      return false;
    }
  }
}
