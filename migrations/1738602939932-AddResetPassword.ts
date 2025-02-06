import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddResetPassword1710000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
      ADD COLUMN "resetPasswordToken" character varying,
      ADD COLUMN "resetPasswordExpires" TIMESTAMP;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
      DROP COLUMN "resetPasswordToken",
      DROP COLUMN "resetPasswordExpires";
    `);
  }
}
