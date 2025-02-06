import { MigrationInterface, QueryRunner } from 'typeorm';

export class SchemaUpdate1738859189780 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Обновляем существующих пользователей, устанавливая isEmailVerified в true
    await queryRunner.query(`
            UPDATE "user"
            SET "isEmailVerified" = true
            WHERE "isEmailVerified" IS NULL;
        `);

    // Устанавливаем значение по умолчанию false для новых пользователей
    await queryRunner.query(`
            ALTER TABLE "user"
            ALTER COLUMN "isEmailVerified" SET DEFAULT false,
            ALTER COLUMN "isEmailVerified" SET NOT NULL;
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user"
            ALTER COLUMN "isEmailVerified" DROP DEFAULT,
            ALTER COLUMN "isEmailVerified" DROP NOT NULL;
        `);
  }
}
