import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1742117888033 implements MigrationInterface {
  name = 'Migration1742117888033';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Проверяем существование таблицы favorites
    if (await queryRunner.hasTable('favorites')) {
      // Проверяем существование ограничения FK_favorites_dish
      const dishConstraintExists = await queryRunner
        .query(
          `
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'FK_favorites_dish' 
            AND conrelid = (SELECT oid FROM pg_class WHERE relname = 'favorites')
          `,
        )
        .then((result) => result.length > 0);

      if (dishConstraintExists) {
        await queryRunner.query(
          `ALTER TABLE "favorites" DROP CONSTRAINT "FK_favorites_dish"`,
        );
      }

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
        // Проверяем существование ограничения FK_favorites_recipe
        const recipeConstraintExists = await queryRunner
          .query(
            `
              SELECT 1 FROM pg_constraint 
              WHERE conname = 'FK_favorites_recipe' 
              AND conrelid = (SELECT oid FROM pg_class WHERE relname = 'favorites')
            `,
          )
          .then((result) => result.length > 0);

        if (recipeConstraintExists) {
          await queryRunner.query(
            `ALTER TABLE "favorites" DROP CONSTRAINT "FK_favorites_recipe"`,
          );
        }

        // Добавляем колонку dishId
        await queryRunner.query(`ALTER TABLE "favorites" ADD "dishId" uuid`);

        // Копируем данные из recipeId в dishId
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
          ALTER TABLE "favorites" ADD CONSTRAINT "FK_favorites_dish" 
          FOREIGN KEY ("dishId") REFERENCES "dish"("id") ON DELETE CASCADE
        `);

        // Удаляем колонку recipeId, если она больше не нужна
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
        // Проверяем существование ограничения FK_favorites_dish
        const dishConstraintExists = await queryRunner
          .query(
            `
              SELECT 1 FROM pg_constraint 
              WHERE conname = 'FK_favorites_dish' 
              AND conrelid = (SELECT oid FROM pg_class WHERE relname = 'favorites')
            `,
          )
          .then((result) => result.length > 0);

        if (dishConstraintExists) {
          await queryRunner.query(
            `ALTER TABLE "favorites" DROP CONSTRAINT "FK_favorites_dish"`,
          );
        }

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
          ALTER TABLE "favorites" ADD CONSTRAINT "FK_favorites_recipe" 
          FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE
        `);

        // Удаляем колонку dishId
        await queryRunner.query(`ALTER TABLE "favorites" DROP COLUMN "dishId"`);
      }
    }
  }
}
