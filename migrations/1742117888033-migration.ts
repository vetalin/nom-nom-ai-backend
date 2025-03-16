import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1742117888033 implements MigrationInterface {
  name = 'Migration1742117888033';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Проверяем существование ограничения перед его удалением
    const constraintExists =
      (await queryRunner.hasTable('favorites')) &&
      (await queryRunner
        .query(
          `
                SELECT 1 FROM pg_constraint 
                WHERE conname = 'FK_favorites_dish' 
                AND conrelid = (SELECT oid FROM pg_class WHERE relname = 'favorites')
            `,
        )
        .then((result) => result.length > 0));

    if (constraintExists) {
      await queryRunner.query(
        `ALTER TABLE "favorites" DROP CONSTRAINT "FK_favorites_dish"`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Проверяем, существует ли уже ограничение
    const constraintExists =
      (await queryRunner.hasTable('favorites')) &&
      (await queryRunner
        .query(
          `
                SELECT 1 FROM pg_constraint 
                WHERE conname = 'FK_favorites_dish' 
                AND conrelid = (SELECT oid FROM pg_class WHERE relname = 'favorites')
            `,
        )
        .then((result) => result.length > 0));

    if (!constraintExists) {
      await queryRunner.query(
        `ALTER TABLE "favorites" ADD CONSTRAINT "FK_favorites_dish" FOREIGN KEY ("dishId") REFERENCES "dish"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
      );
    }
  }
}
