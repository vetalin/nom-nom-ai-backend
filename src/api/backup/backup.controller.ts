import {
  Controller,
  Post,
  Logger,
  UnauthorizedException,
  Body,
  HttpCode,
  HttpStatus,
  Get,
} from '@nestjs/common';
import { BackupService } from './backup.service';

@Controller('backup')
export class BackupController {
  private readonly logger = new Logger(BackupController.name);

  constructor(private readonly backupService: BackupService) {}

  @Post('create')
  @HttpCode(HttpStatus.OK)
  async createBackup(@Body() body: { key: string }) {
    if (body.key !== 'GLyy2w0x9S776lYb1M') {
      this.logger.warn('Неверный ключ для резервного копирования');
      throw new UnauthorizedException('Неверный ключ');
    }
    return this.backupService.createBackup();
  }

  @Get('list')
  @HttpCode(HttpStatus.OK)
  async getBackups(@Body() body: { key: string }) {
    if (body.key !== 'GLyy2w0x9S776lYb1M') {
      this.logger.warn('Неверный ключ для резервного копирования');
      throw new UnauthorizedException('Неверный ключ');
    }
    return this.backupService.getAvailableBackups();
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  async restoreBackup(@Body() body: { backupKey: string; key: string }) {
    if (body.key !== 'GLyy2w0x9S776lYb1M') {
      this.logger.warn('Неверный ключ для резервного копирования');
      throw new UnauthorizedException('Неверный ключ');
    }
    await this.backupService.restoreFromS3Backup(body.backupKey);
    return { message: 'Восстановление базы данных успешно завершено' };
  }
}
