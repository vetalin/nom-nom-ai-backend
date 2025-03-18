import { Module } from '@nestjs/common';
import { BackupService } from './backup.service';
import { BackupController } from './backup.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { S3Module } from '../../services/s3.module';

@Module({
  imports: [ScheduleModule.forRoot(), S3Module],
  providers: [BackupService],
  controllers: [BackupController],
  exports: [BackupService],
})
export class BackupModule {}
