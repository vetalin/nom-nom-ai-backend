import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserFields1738860200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Добавляем все необходимые поля
    await queryRunner.query(`
            ALTER TABLE "user"
            ADD COLUMN IF NOT EXISTS "isEmailVerified" boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "verificationCode" character varying,
            ADD COLUMN IF NOT EXISTS "verificationCodeExpires" TIMESTAMP,
            ADD COLUMN IF NOT EXISTS "resetPasswordToken" character varying,
            ADD COLUMN IF NOT EXISTS "resetPasswordExpires" TIMESTAMP;
        `);

    // Обновляем существующих пользователей
    await queryRunner.query(`
            UPDATE "user"
            SET "isEmailVerified" = true
            WHERE "isEmailVerified" = false;
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user"
            DROP COLUMN IF EXISTS "resetPasswordToken",
            DROP COLUMN IF EXISTS "resetPasswordExpires",
            DROP COLUMN IF EXISTS "verificationCode",
            DROP COLUMN IF EXISTS "verificationCodeExpires",
            DROP COLUMN IF EXISTS "isEmailVerified";
        `);
  }
}
