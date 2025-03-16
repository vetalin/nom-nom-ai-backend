import {
  Controller,
  Post,
  Logger,
  UnauthorizedException,
  Body,
} from '@nestjs/common';
import { BackupService } from './backup.service';

@Controller('admin/backups')
export class BackupController {
  private readonly logger = new Logger(BackupController.name);

  constructor(private backupService: BackupService) {}

  @Post('trigger')
  async triggerBackup(@Body() body: { key: string }) {
    if (body.key !== 'GLyy2w0x9S776lYb1M') {
      this.logger.warn('Неверный ключ для резервного копирования');
      throw new UnauthorizedException('Неверный ключ');
    }
    this.logger.log('Запущено ручное резервное копирование');
    await this.backupService.triggerBackup();
    return { message: 'Процесс резервного копирования запущен' };
  }
}
