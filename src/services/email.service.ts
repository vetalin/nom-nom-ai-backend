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
      throw new Error('SMTP_USER is not configured');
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

    // Check connection at startup
    this.transporter.verify((error, success) => {
      if (error) {
        console.error('Error checking SMTP connection:', error);
      } else {
        console.log('SMTP server is ready to send emails');
      }
    });
  }

  private compileTemplate(template: string, data: EmailTemplateData): string {
    let result = template;
    Object.entries(data).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(regex, value || '');
    });

    // Process conditional blocks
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
      title: 'Email Verification - Nom-Nom AI',
      header: 'Email Verification',
      mainText:
        'To verify your email address, please use the following code:',
      code: code,
    };

    return this.sendEmail({
      to: email,
      subject: 'Email Verification',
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
      title: 'Subscription Confirmed - Nom-Nom AI',
      header: 'Subscription Successfully Activated!',
      mainText: `Thank you for subscribing to our premium service! You now have access to all features of our service.\n\nYour subscription is active until: ${expiryDate}`,
      buttonLink: profileLink,
      buttonText: 'Go to My Account',
      additionalText: `${thankYouText}\n\nIf you have any questions, you can always contact our support team.`,
    };

    return this.sendEmail({
      to: email,
      subject: 'Subscription Confirmed - Nom-Nom AI',
      content: this.compileTemplate(emailTemplate, templateData),
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    const resetLink = `${this.configService.get<string>(
      'FRONTEND_URL',
    )}/reset-password?token=${token}`;

    const templateData: EmailTemplateData = {
      title: 'Password Reset - Nom-Nom AI',
      header: 'Password Reset',
      mainText:
        'You have requested a password reset. To create a new password, please click the button below:',
      buttonLink: resetLink,
      buttonText: 'Reset Password',
      additionalText: 'This link is valid for 1 hour.',
    };

    return this.sendEmail({
      to: email,
      subject: 'Password Reset',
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
      title: 'Subscription Information - Nom-Nom AI',
      header: 'Subscription Payment Issue',
      mainText: failureText,
      buttonLink: profileLink,
      buttonText: 'Go to My Account',
      additionalText:
        'If you have any questions or need assistance, please contact our support team.',
    };

    return this.sendEmail({
      to: email,
      subject: 'Subscription Information - Nom-Nom AI',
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
      console.error('Error sending email:', error);
      return false;
    }
  }
}
