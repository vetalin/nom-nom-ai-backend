import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import { LoggerService } from './logger.service';

@Injectable()
export class S3Service {
  private readonly s3: AWS.S3;
  private readonly logger: LoggerService;
  private readonly bucketName: string;

  constructor(
    private readonly configService: ConfigService,
    logger: LoggerService,
  ) {
    this.logger = logger;

    this.s3 = new AWS.S3({
      region: this.configService.get('AWS_REGION'),
      endpoint: this.configService.get('AWS_ENDPOINT'),
      credentials: {
        accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY'),
      },
    });
    this.bucketName = this.configService.get('AWS_BUCKET_NAME');
  }

  async uploadImage(
    imageBuffer: Buffer,
    fileName: string,
    contentType: string,
  ): Promise<string> {
    try {
      const uploadResult = await this.s3
        .upload({
          Bucket: this.bucketName,
          Body: imageBuffer,
          Key: `dishes/${fileName}`,
          ContentType: contentType,
          ACL: 'public-read',
        })
        .promise();

      return uploadResult.Location;
    } catch (error) {
      this.logger.error(`Failed to upload image to S3: ${error.message}`);
      throw error;
    }
  }

  async deleteImage(imageUrl: string): Promise<void> {
    try {
      const key = this.getKeyFromUrl(imageUrl);
      await this.s3
        .deleteObject({
          Bucket: this.bucketName,
          Key: key,
        })
        .promise();
    } catch (error) {
      this.logger.error(`Failed to delete image from S3: ${error.message}`);
      throw error;
    }
  }

  // Новый метод для загрузки дампов базы данных
  async uploadDatabaseBackup(
    fileBuffer: Buffer,
    key: string,
    contentType: string,
  ): Promise<string> {
    try {
      const uploadResult = await this.s3
        .upload({
          Bucket: this.bucketName,
          Body: fileBuffer,
          Key: key,
          ContentType: contentType,
          // Устанавливаем private для бэкапов в отличие от изображений
          ACL: 'private',
        })
        .promise();

      return uploadResult.Location;
    } catch (error) {
      this.logger.error(
        `Failed to upload database backup to S3: ${error.message}`,
      );
      throw error;
    }
  }

  // Метод для получения списка бэкапов
  async listDatabaseBackups(
    prefix: string = 'backups/',
  ): Promise<AWS.S3.ObjectList> {
    try {
      const listResult = await this.s3
        .listObjects({
          Bucket: this.bucketName,
          Prefix: prefix,
        })
        .promise();

      return listResult.Contents || [];
    } catch (error) {
      this.logger.error(`Failed to list database backups: ${error.message}`);
      throw error;
    }
  }

  // Метод для удаления старых бэкапов
  async deleteBackup(key: string): Promise<void> {
    try {
      await this.s3
        .deleteObject({
          Bucket: this.bucketName,
          Key: key,
        })
        .promise();

      this.logger.log(`Successfully deleted backup: ${key}`);
    } catch (error) {
      this.logger.error(`Failed to delete backup from S3: ${error.message}`);
      throw error;
    }
  }

  private getKeyFromUrl(url: string): string {
    const urlParts = url.split('/');
    return urlParts.slice(3).join('/');
  }
}
