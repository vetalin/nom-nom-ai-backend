import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3 } from 'aws-sdk';
import { Cron, CronExpression } from '@nestjs/schedule';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { mkdir } from 'fs/promises';
import { S3Service } from '../../services/s3.service';
import { LoggerService } from '../../services/logger.service';

const execPromise = promisify(exec);
const unlinkPromise = promisify(fs.unlink);
const readdirPromise = promisify(fs.readdir);
const statPromise = promisify(fs.stat);
const mkdirPromise = mkdir;

@Injectable()
export class BackupService {
  private readonly s3: S3;
  private readonly backupDir: string;
  private readonly dbUser: string;
  private readonly dbPassword: string;
  private readonly dbName: string;
  private readonly dbHost: string;
  private readonly dbPort: string;
  private readonly retentionDays: number;
  private readonly backupBucketName: string;
  private readonly postgresContainerName: string;
  private readonly useDockerForBackup: boolean;
  private readonly dateFormat: string;
  private readonly logger: LoggerService;

  constructor(
    private configService: ConfigService,
    private s3Service: S3Service,
    logger: LoggerService,
  ) {
    this.logger = logger;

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
    this.dbPassword = this.configService.get<string>('DATABASE_PASSWORD');
    this.dbName = this.configService.get<string>('DATABASE_DB');

    // Используем имя контейнера PostgreSQL как хост, если мы в Docker-сети
    this.postgresContainerName = this.configService.get<string>(
      'POSTGRES_CONTAINER_NAME',
      'postgres_container',
    );

    // Если мы в Docker-сети, используем имя контейнера как хост
    const useDockerNetwork = this.configService.get<boolean>(
      'USE_DOCKER_NETWORK',
      false,
    );

    this.dbHost = useDockerNetwork
      ? this.postgresContainerName
      : this.configService.get<string>('DATABASE_HOST', 'localhost');

    this.dbPort = this.configService.get<string>('DATABASE_PORT', '5432');
    this.retentionDays = this.configService.get<number>(
      'BACKUP_RETENTION_DAYS',
      7,
    );

    // Этот флаг больше не используется, так как мы не используем Docker CLI
    this.useDockerForBackup = false;

    // Создаем директорию для бэкапов, если она не существует
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }

    this.dateFormat = 'YYYY-MM-DD HH:mm:ss';
  }

  // Проверка наличия необходимых утилит
  private async checkRequiredTools(): Promise<boolean> {
    try {
      // Проверяем наличие pg_dump
      await execPromise('which pg_dump');

      // Проверяем версию pg_dump
      const { stdout: pgDumpVersion } = await execPromise('pg_dump --version');
      this.logger.log(`Версия pg_dump: ${pgDumpVersion.trim()}`);

      // Проверяем наличие gzip
      await execPromise('which gzip');
      return true;
    } catch (error) {
      this.logger.error(
        'Не найдены необходимые утилиты (pg_dump или gzip). Пожалуйста, установите их в контейнер.',
        error.message,
      );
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

      // Создание полного дампа базы данных с данными в формате custom
      const pgDumpCmd = `PGPASSWORD="${this.dbPassword}" pg_dump -h ${this.dbHost} -p ${this.dbPort} -U ${this.dbUser} -d ${this.dbName} -F c -b -v -f ${backupFilePath}`;

      this.logger.log(
        `Выполнение команды создания дампа: ${pgDumpCmd.replace(
          this.dbPassword,
          '******',
        )}`,
      );
      const { stdout, stderr } = await execPromise(pgDumpCmd);

      if (stderr) {
        this.logger.log(`Вывод pg_dump: ${stderr}`);
      }

      this.logger.log(`Дамп базы данных создан: ${backupFilePath}`);

      // Проверяем размер созданного файла
      const stats = await statPromise(backupFilePath);
      this.logger.log(`Размер дампа: ${stats.size} байт`);

      if (stats.size < 1000) {
        this.logger.warn(
          `Внимание: размер дампа слишком мал (${stats.size} байт), возможно, данные не были включены`,
        );
      }

      // Загрузка в S3 без сжатия
      const fileBuffer = fs.readFileSync(backupFilePath);

      // Загрузка в S3 с использованием отдельного bucket
      const s3Key = `${this.dbName}/${backupFileName}`;
      const uploadUrl = await this.uploadDatabaseBackup(
        fileBuffer,
        s3Key,
        'application/octet-stream',
      );

      this.logger.log(`Резервная копия загружена в S3: ${uploadUrl}`);

      // Удаление локального файла после загрузки
      await unlinkPromise(backupFilePath);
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

  // Метод для восстановления базы данных из S3 по ключу файла
  async restoreFromS3Backup(backupKey: string): Promise<void> {
    this.logger.log(
      `Начало восстановления базы данных из S3 по ключу: ${backupKey}`,
    );

    // Создаем временную директорию для восстановления, если она не существует
    const tempRestoreDir = path.join(this.backupDir, 'temp_restore');
    await mkdirPromise(tempRestoreDir, { recursive: true });

    // Генерируем уникальное имя файла для загруженной резервной копии
    const timestamp = new Date().toISOString().replace(/:/g, '-');
    const downloadedFileName = `downloaded_backup_${timestamp}.dump`;
    const downloadedFilePath = path.join(tempRestoreDir, downloadedFileName);

    try {
      // Получаем файл из S3
      this.logger.log(
        `Загрузка файла резервной копии из S3 по ключу: ${backupKey}`,
      );

      // Проверяем, существует ли файл в S3
      try {
        const headObject = await this.s3
          .headObject({
            Bucket: this.backupBucketName,
            Key: backupKey,
          })
          .promise();

        // Проверяем размер файла в S3
        if (headObject.ContentLength && headObject.ContentLength < 1000) {
          this.logger.error(
            `Файл в S3 слишком мал (${headObject.ContentLength} байт), возможно, файл поврежден`,
          );
          throw new Error(
            `Файл резервной копии в S3 слишком мал (${headObject.ContentLength} байт), возможно, файл поврежден`,
          );
        }

        this.logger.log(
          `Файл найден в S3: ${backupKey}, размер: ${
            headObject.ContentLength || 'неизвестен'
          } байт`,
        );
      } catch (error) {
        if (error.code === 'NotFound') {
          this.logger.error(`Файл не найден в S3: ${backupKey}`);
          throw new Error(`Файл резервной копии не найден в S3: ${backupKey}`);
        }
        throw error;
      }

      // Загружаем файл из S3
      const s3Object = await this.s3
        .getObject({
          Bucket: this.backupBucketName,
          Key: backupKey,
        })
        .promise();

      // Сохраняем файл локально
      fs.writeFileSync(downloadedFilePath, s3Object.Body as Buffer);

      // Проверяем размер загруженного файла
      const fileStats = await statPromise(downloadedFilePath);
      this.logger.log(
        `Файл резервной копии загружен из S3: ${downloadedFilePath}, размер: ${fileStats.size} байт`,
      );

      if (fileStats.size < 1000) {
        this.logger.error(
          `Файл резервной копии слишком мал (${fileStats.size} байт), возможно, файл поврежден или загружен не полностью`,
        );
        throw new Error(
          `Файл резервной копии слишком мал (${fileStats.size} байт), возможно, файл поврежден или загружен не полностью`,
        );
      }

      // Проверяем, что файл существует и доступен для чтения
      try {
        await fs.promises.access(downloadedFilePath, fs.constants.R_OK);
        this.logger.log(
          `Файл ${downloadedFilePath} существует и доступен для чтения`,
        );
      } catch (error) {
        this.logger.error(
          `Файл ${downloadedFilePath} не существует или недоступен для чтения: ${error.message}`,
        );
        throw new Error(
          `Файл резервной копии не существует или недоступен для чтения: ${error.message}`,
        );
      }

      // Восстанавливаем базу данных
      this.logger.log(
        `Восстановление базы данных из файла: ${downloadedFilePath}`,
      );

      // Сначала очищаем базу данных
      this.logger.log('Очистка базы данных перед восстановлением...');
      const dropCommand = `PGPASSWORD=${this.dbPassword} psql -h ${this.dbHost} -p ${this.dbPort} -U ${this.dbUser} -d ${this.dbName} -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO \\"${this.dbUser}\\"; GRANT ALL ON SCHEMA public TO public;"`;

      this.logger.log(
        `Выполнение команды очистки: ${dropCommand.replace(
          this.dbPassword,
          '******',
        )}`,
      );
      await execPromise(dropCommand);
      this.logger.log('База данных очищена');

      // Создаем необходимые расширения
      this.logger.log('Создание необходимых расширений...');
      const createExtensionsCommand = `PGPASSWORD=${this.dbPassword} psql -h ${this.dbHost} -p ${this.dbPort} -U ${this.dbUser} -d ${this.dbName} -c "CREATE EXTENSION IF NOT EXISTS \\"uuid-ossp\\";"`;

      this.logger.log(
        `Выполнение команды создания расширений: ${createExtensionsCommand.replace(
          this.dbPassword,
          '******',
        )}`,
      );
      await execPromise(createExtensionsCommand);
      this.logger.log('Расширения созданы');

      // Затем восстанавливаем из бэкапа (используем pg_restore для custom формата)
      const restoreCommand = `PGPASSWORD=${this.dbPassword} pg_restore -h ${this.dbHost} -p ${this.dbPort} -U ${this.dbUser} -d ${this.dbName} --clean --no-owner --no-privileges --if-exists -c -v ${downloadedFilePath}`;

      this.logger.log(
        `Выполнение команды восстановления: ${restoreCommand.replace(
          this.dbPassword,
          '******',
        )}`,
      );

      try {
        const { stdout, stderr } = await execPromise(restoreCommand);

        if (stderr) {
          // Проверяем, есть ли в выводе реальные ошибки
          if (
            stderr.includes('error:') &&
            !stderr.includes('errors ignored on restore')
          ) {
            this.logger.error(`Ошибки при восстановлении: ${stderr}`);
            throw new Error(`Ошибки при восстановлении базы данных: ${stderr}`);
          } else {
            // Это обычный вывод pg_restore в режиме verbose или предупреждения
            this.logger.log(`Вывод pg_restore: ${stderr}`);
          }
        }

        this.logger.log('База данных успешно восстановлена');
      } catch (error) {
        // Проверяем, есть ли в выводе только предупреждения или обычный вывод
        if (error.stderr) {
          if (
            error.stderr.includes('error:') &&
            !error.stderr.includes('errors ignored on restore')
          ) {
            this.logger.error(`Ошибки при восстановлении: ${error.stderr}`);
            throw error;
          } else {
            this.logger.log(
              `Восстановление завершено с выводом: ${error.stderr}`,
            );
            this.logger.log('База данных успешно восстановлена');
          }
        } else {
          throw error;
        }
      }

      // Очищаем временные файлы
      await unlinkPromise(downloadedFilePath);
      this.logger.log(`Временные файлы удалены`);
    } catch (error) {
      this.logger.error(
        `Ошибка при восстановлении базы данных: ${error.message}`,
      );

      // Пытаемся очистить временные файлы даже в случае ошибки
      try {
        if (fs.existsSync(downloadedFilePath)) {
          await unlinkPromise(downloadedFilePath);
        }
      } catch (cleanupError) {
        this.logger.error(
          `Ошибка при очистке временных файлов: ${cleanupError.message}`,
        );
      }

      throw error;
    }
  }

  // Метод для получения списка доступных резервных копий
  async getAvailableBackups(): Promise<
    { key: string; lastModified: Date; size: number }[]
  > {
    try {
      const backups = await this.listDatabaseBackups();

      return backups
        .filter((backup) => backup.Key && backup.LastModified && backup.Size)
        .map((backup) => ({
          key: backup.Key,
          lastModified: backup.LastModified,
          size: backup.Size,
        }))
        .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime()); // Сортировка по дате (новые сначала)
    } catch (error) {
      this.logger.error(
        `Ошибка при получении списка доступных резервных копий: ${error.message}`,
      );
      throw error;
    }
  }
}
