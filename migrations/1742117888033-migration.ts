import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1742117888033 implements MigrationInterface {
  name = 'Migration1742117888033';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Проверяем существование таблицы favorites
    if (await queryRunner.hasTable('favorites')) {
      // Проверяем существование колонки recipeId
      const hasRecipeIdColumn = await queryRunner
        .query(
          `
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'favorites' AND column_name = 'recipeId'
          `,
        )
        .then((result) => result.length > 0);

      // Проверяем существование колонки dishId
      const hasDishIdColumn = await queryRunner
        .query(
          `
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'favorites' AND column_name = 'dishId'
          `,
        )
        .then((result) => result.length > 0);

      // Если есть recipeId, но нет dishId, добавляем dishId и копируем данные
      if (hasRecipeIdColumn && !hasDishIdColumn) {
        // Удаляем ограничения внешнего ключа для recipeId
        // Используем точные имена ограничений из скриншота
        await queryRunner.query(`
          DO $$
          BEGIN
            IF EXISTS (
              SELECT 1 FROM pg_constraint 
              WHERE conname = 'FK_1346971f425f498cae5e6faa6a8'
            ) THEN
              ALTER TABLE "favorites" DROP CONSTRAINT "FK_1346971f425f498cae5e6faa6a8";
            END IF;
          END $$;
        `);

        // Добавляем колонку dishId
        await queryRunner.query(`ALTER TABLE "favorites" ADD "dishId" uuid`);

        // Копируем данные из recipeId в dishId через связь в таблице recipe
        await queryRunner.query(`
          UPDATE "favorites" f
          SET "dishId" = (
            SELECT r."dishId" FROM "recipe" r WHERE r.id = f."recipeId"
          )
          WHERE f."recipeId" IS NOT NULL
        `);

        // Добавляем ограничение NOT NULL для dishId
        await queryRunner.query(
          `ALTER TABLE "favorites" ALTER COLUMN "dishId" SET NOT NULL`,
        );

        // Добавляем внешний ключ для dishId
        await queryRunner.query(`
          ALTER TABLE "favorites" ADD CONSTRAINT "FK_e747534006c6e3c2f09939da60f" 
          FOREIGN KEY ("dishId") REFERENCES "dish"("id") ON DELETE CASCADE
        `);

        // Удаляем колонку recipeId
        await queryRunner.query(
          `ALTER TABLE "favorites" DROP COLUMN "recipeId"`,
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Проверяем существование таблицы favorites
    if (await queryRunner.hasTable('favorites')) {
      // Проверяем существование колонки dishId
      const hasDishIdColumn = await queryRunner
        .query(
          `
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'favorites' AND column_name = 'dishId'
          `,
        )
        .then((result) => result.length > 0);

      // Проверяем существование колонки recipeId
      const hasRecipeIdColumn = await queryRunner
        .query(
          `
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'favorites' AND column_name = 'recipeId'
          `,
        )
        .then((result) => result.length > 0);

      // Если есть dishId, но нет recipeId, восстанавливаем recipeId
      if (hasDishIdColumn && !hasRecipeIdColumn) {
        // Удаляем ограничение внешнего ключа для dishId
        await queryRunner.query(`
          DO $$
          BEGIN
            IF EXISTS (
              SELECT 1 FROM pg_constraint 
              WHERE conname = 'FK_e747534006c6e3c2f09939da60f'
            ) THEN
              ALTER TABLE "favorites" DROP CONSTRAINT "FK_e747534006c6e3c2f09939da60f";
            END IF;
          END $$;
        `);

        // Добавляем колонку recipeId
        await queryRunner.query(`ALTER TABLE "favorites" ADD "recipeId" uuid`);

        // Находим соответствующие рецепты для блюд и заполняем recipeId
        await queryRunner.query(`
          UPDATE "favorites" f
          SET "recipeId" = (
            SELECT r.id FROM "recipe" r WHERE r."dishId" = f."dishId" LIMIT 1
          )
          WHERE f."dishId" IS NOT NULL
        `);

        // Добавляем внешний ключ для recipeId
        await queryRunner.query(`
          ALTER TABLE "favorites" ADD CONSTRAINT "FK_1346971f425f498cae5e6faa6a8" 
          FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE
        `);

        // Удаляем колонку dishId
        await queryRunner.query(`ALTER TABLE "favorites" DROP COLUMN "dishId"`);
      }
    }
  }
}
