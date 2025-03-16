import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddForeignKeyToDishId1742106524549 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Проверяем существование внешнего ключа перед созданием
    const foreignKeyExists = await queryRunner.query(`
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'FK_favorites_dish'
        `);

    if (foreignKeyExists.length === 0) {
      await queryRunner.query(`
                ALTER TABLE "favorites" 
                ADD CONSTRAINT "FK_favorites_dish" 
                FOREIGN KEY ("dishId") 
                REFERENCES "dish"("id") 
                ON DELETE CASCADE
            `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "favorites" 
            DROP CONSTRAINT IF EXISTS "FK_favorites_dish"
        `);
  }
}
