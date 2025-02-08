import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSearchDishRelation1738859531367 implements MigrationInterface {
  name = 'AddSearchDishRelation1738859531367';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Добавляем колонку searchId в таблицу dish
    await queryRunner.query(`ALTER TABLE "dish" ADD "searchId" uuid`);

    // Создаем внешний ключ
    await queryRunner.query(
      `ALTER TABLE "dish" ADD CONSTRAINT "FK_dish_search" FOREIGN KEY ("searchId") REFERENCES "search"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Удаляем внешний ключ
    await queryRunner.query(
      `ALTER TABLE "dish" DROP CONSTRAINT "FK_dish_search"`,
    );

    // Удаляем колонку searchId
    await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "searchId"`);
  }
}
