import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3 } from 'aws-sdk';
import { Cron, CronExpression } from '@nestjs/schedule';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';

const execPromise = promisify(exec);
const unlinkPromise = promisify(fs.unlink);
const readdirPromise = promisify(fs.readdir);
const statPromise = promisify(fs.stat);

@Injectable()
export class DatabaseBackupService {
  private readonly logger = new Logger(DatabaseBackupService.name);
  private readonly s3: S3;
  private readonly backupDir: string;
  private readonly dbUser: string;
  private readonly dbPass: string;
  private readonly dbName: string;
  private readonly dbHost: string;
  private readonly dbPort: string;
  private readonly retentionDays: number;
  private readonly backupBucketName: string;
  private readonly postgresContainerName: string;
  private readonly useDockerForBackup: boolean;

  constructor(private configService: ConfigService) {
    // Инициализация S3 с отдельными учетными данными для бэкапов
    this.s3 = new S3({
      region: this.configService.get('BACKUP_AWS_REGION'),
      endpoint: this.configService.get('BACKUP_AWS_ENDPOINT'),
      credentials: {
        accessKeyId: this.configService.get('BACKUP_AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.get('BACKUP_AWS_SECRET_ACCESS_KEY'),
      },
    });

    this.backupBucketName = this.configService.get('BACKUP_AWS_BUCKET_NAME');
    this.backupDir = this.configService.get<string>(
      'BACKUP_DIR',
      '/tmp/backups',
    );
    this.dbUser = this.configService.get<string>('DATABASE_USER');
    this.dbPass = this.configService.get<string>('DATABASE_PASSWORD');
    this.dbName = this.configService.get<string>('DATABASE_DB');
    this.dbHost = this.configService.get<string>('DATABASE_HOST', 'localhost');
    this.dbPort = this.configService.get<string>('DATABASE_PORT', '5432');
    this.retentionDays = this.configService.get<number>(
      'BACKUP_RETENTION_DAYS',
      7,
    );
    this.postgresContainerName = this.configService.get<string>(
      'POSTGRES_CONTAINER_NAME',
      'postgres_container',
    );
    this.useDockerForBackup = this.configService.get<boolean>(
      'USE_DOCKER_FOR_BACKUP',
      true,
    );

    // Создаем директорию для бэкапов, если она не существует
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  // Проверка наличия необходимых утилит
  private async checkRequiredTools(): Promise<boolean> {
    try {
      if (this.useDockerForBackup) {
        // Проверяем наличие Docker
        await execPromise('which docker');
        // Проверяем доступность контейнера PostgreSQL
        await execPromise(`docker ps | grep ${this.postgresContainerName}`);
      } else {
        // Проверяем наличие pg_dump
        await execPromise('which pg_dump');
      }
      // Проверяем наличие gzip
      await execPromise('which gzip');
      return true;
    } catch (error) {
      if (this.useDockerForBackup) {
        this.logger.error(
          'Не найдены необходимые утилиты (docker) или контейнер PostgreSQL недоступен.',
          error.message,
        );
      } else {
        this.logger.error(
          'Не найдены необходимые утилиты (pg_dump или gzip).',
          error.message,
        );
      }
      return false;
    }
  }

  // Запуск бэкапа каждый день в 2 часа ночи
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async createBackup() {
    try {
      this.logger.log('Начало резервного копирования базы данных...');

      // Проверяем наличие необходимых утилит
      const toolsAvailable = await this.checkRequiredTools();
      if (!toolsAvailable) {
        this.logger.error(
          'Резервное копирование отменено из-за отсутствия необходимых утилит.',
        );
        return;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFileName = `backup_${this.dbName}_${timestamp}.dump`;
      const backupFilePath = path.join(this.backupDir, backupFileName);

      // Создание дампа базы данных
      let pgDumpCmd: string;

      if (this.useDockerForBackup) {
        // Используем Docker для выполнения pg_dump внутри контейнера PostgreSQL
        pgDumpCmd = `docker exec ${this.postgresContainerName} pg_dump -U ${this.dbUser} -d ${this.dbName} -F c -f /tmp/${backupFileName} && docker cp ${this.postgresContainerName}:/tmp/${backupFileName} ${backupFilePath} && docker exec ${this.postgresContainerName} rm /tmp/${backupFileName}`;
      } else {
        // Используем локальную установку pg_dump
        pgDumpCmd = `PGPASSWORD="${this.dbPass}" pg_dump -h ${this.dbHost} -p ${this.dbPort} -U ${this.dbUser} -d ${this.dbName} -F c -f ${backupFilePath}`;
      }

      await execPromise(pgDumpCmd);
      this.logger.log(`Дамп базы данных создан: ${backupFilePath}`);

      // Сжатие дампа
      const gzipCmd = `gzip ${backupFilePath}`;
      await execPromise(gzipCmd);
      this.logger.log('Дамп базы данных сжат');

      const compressedFilePath = `${backupFilePath}.gz`;
      const fileBuffer = fs.readFileSync(compressedFilePath);

      // Загрузка в S3 с использованием отдельного bucket
      const s3Key = `${this.dbName}/${backupFileName}.gz`;
      const uploadUrl = await this.uploadDatabaseBackup(
        fileBuffer,
        s3Key,
        'application/gzip',
      );

      this.logger.log(`Резервная копия загружена в S3: ${uploadUrl}`);

      // Удаление локального файла после загрузки
      await unlinkPromise(compressedFilePath);
      this.logger.log('Локальный файл резервной копии удален');

      // Очистка старых бэкапов в S3
      await this.cleanupOldBackups();

      this.logger.log('Резервное копирование базы данных успешно завершено');
    } catch (error) {
      this.logger.error(
        `Ошибка резервного копирования базы данных: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  // Метод для ручного запуска бэкапа
  async triggerBackup() {
    return this.createBackup();
  }

  // Метод для загрузки дампа базы данных в S3
  private async uploadDatabaseBackup(
    fileBuffer: Buffer,
    key: string,
    contentType: string,
  ): Promise<string> {
    try {
      const uploadResult = await this.s3
        .upload({
          Bucket: this.backupBucketName,
          Body: fileBuffer,
          Key: key,
          ContentType: contentType,
          ACL: 'private',
        })
        .promise();

      return uploadResult.Location;
    } catch (error) {
      this.logger.error(
        `Ошибка загрузки дампа базы данных в S3: ${error.message}`,
      );
      throw error;
    }
  }

  // Метод для получения списка бэкапов
  private async listDatabaseBackups(
    prefix: string = `${this.dbName}/`,
  ): Promise<S3.ObjectList> {
    try {
      const listResult = await this.s3
        .listObjects({
          Bucket: this.backupBucketName,
          Prefix: prefix,
        })
        .promise();

      return listResult.Contents || [];
    } catch (error) {
      this.logger.error(
        `Ошибка получения списка дампов базы данных: ${error.message}`,
      );
      throw error;
    }
  }

  // Метод для удаления бэкапа
  private async deleteBackup(key: string): Promise<void> {
    try {
      await this.s3
        .deleteObject({
          Bucket: this.backupBucketName,
          Key: key,
        })
        .promise();

      this.logger.log(`Успешно удален бэкап: ${key}`);
    } catch (error) {
      this.logger.error(`Ошибка удаления бэкапа из S3: ${error.message}`);
      throw error;
    }
  }

  // Очистка старых бэкапов
  private async cleanupOldBackups() {
    try {
      const backups = await this.listDatabaseBackups();

      // Получаем дату, которая была retentionDays дней назад
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

      // Фильтруем бэкапы старше cutoffDate
      const oldBackups = backups.filter((backup) => {
        return backup.LastModified && backup.LastModified < cutoffDate;
      });

      // Удаляем старые бэкапы
      for (const backup of oldBackups) {
        if (backup.Key) {
          await this.deleteBackup(backup.Key);
          this.logger.log(`Удален старый бэкап: ${backup.Key}`);
        }
      }

      this.logger.log(
        `Очистка старых бэкапов завершена. Удалено ${oldBackups.length} файлов.`,
      );
    } catch (error) {
      this.logger.error(`Ошибка при очистке старых бэкапов: ${error.message}`);
    }
  }
}
