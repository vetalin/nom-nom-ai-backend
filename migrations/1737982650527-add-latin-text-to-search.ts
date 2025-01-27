import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLatinTextToSearch1737982650527 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    try {
      console.log('Starting migration: Adding latinText column...');

      // Сначала добавляем колонку как nullable
      await queryRunner.query(
        `ALTER TABLE "search" ADD COLUMN IF NOT EXISTS "latinText" character varying`,
      );
      console.log('Column added successfully');

      // Обновляем существующие записи, транслитерируя text в latinText
      await queryRunner.query(`
        UPDATE "search"
        SET "latinText" = LOWER(
          TRANSLATE(
            text,
            'абвгдеёжзийклмнопрстуфхцчшщъыьэюя ',
            'abvgdeezziyklmnoprstufhccssyyyeuya-'
          )
        )
        WHERE "latinText" IS NULL;
      `);
      console.log('Existing records updated successfully');

      // После заполнения данных делаем колонку NOT NULL
      await queryRunner.query(
        `ALTER TABLE "search" ALTER COLUMN "latinText" SET NOT NULL`,
      );
      console.log('Column set to NOT NULL successfully');

      // Проверяем результат
      const result = await queryRunner.query(
        `SELECT COUNT(*) as count FROM "search" WHERE "latinText" IS NULL;`,
      );
      console.log('Null values check:', result);
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    try {
      await queryRunner.query(
        `ALTER TABLE "search" DROP COLUMN IF EXISTS "latinText"`,
      );
      console.log('Column dropped successfully');
    } catch (error) {
      console.error('Migration revert failed:', error);
      throw error;
    }
  }
}
