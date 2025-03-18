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
import { LoggerService } from '../../services/logger.service';

@Controller('backup')
export class BackupController {
  private readonly logger: LoggerService;

  constructor(
    private readonly backupService: BackupService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('BackupController');
  }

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
