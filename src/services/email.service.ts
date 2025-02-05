import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface SendEmailOptions {
  to: string;
  subject: string;
  content: string;
}

@Injectable()
export class EmailService {
  private readonly apiToken: string;
  private readonly senderEmail: string;
  private readonly apiUrl = 'https://send.api.mailtrap.io/api/send';

  constructor(private readonly configService: ConfigService) {
    this.apiToken = this.configService.get<string>('MAILTRAP_API_TOKEN');
    if (!this.apiToken) {
      throw new Error('MAILTRAP_API_TOKEN не настроен в конфигурации');
    }

    this.senderEmail = this.configService.get<string>(
      'MAILTRAP_SENDER_EMAIL',
      'noreply@nom-nom-ai.ru',
    );
  }

  async sendVerificationCode(email: string, code: string): Promise<boolean> {
    const options: SendEmailOptions = {
      to: email,
      subject: 'Код подтверждения',
      content: `Ваш код подтверждения: ${code}`,
    };

    return this.sendEmail(options);
  }

  private async sendEmail(options: SendEmailOptions): Promise<boolean> {
    try {
      const payload = {
        from: {
          email: this.senderEmail,
          name: 'Nom-Nom AI',
        },
        to: [
          {
            email: options.to,
          },
        ],
        subject: options.subject,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>Nom-Nom AI</h2>
            <p>${options.content}</p>
            <p>С уважением,<br>Команда Nom-Nom AI</p>
          </div>
        `,
        category: 'Verification',
      };

      const response = await axios.post(this.apiUrl, payload, {
        headers: {
          'Api-Token': this.apiToken,
          'Content-Type': 'application/json',
        },
      });

      return response.status === 200;
    } catch (error) {
      console.error(
        'Ошибка при отправке email:',
        error.response?.data || error.message,
      );
      return false;
    }
  }
}
