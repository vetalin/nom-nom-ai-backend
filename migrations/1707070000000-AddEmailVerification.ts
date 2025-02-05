import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmailVerification1707070000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
      ADD COLUMN "isEmailVerified" boolean NOT NULL DEFAULT false,
      ADD COLUMN "verificationCode" character varying,
      ADD COLUMN "verificationCodeExpires" TIMESTAMP;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
      DROP COLUMN "isEmailVerified",
      DROP COLUMN "verificationCode",
      DROP COLUMN "verificationCodeExpires";
    `);
  }
}
