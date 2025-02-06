import { MigrationInterface, QueryRunner } from 'typeorm';

export class ClearMigrations1738860100000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            TRUNCATE TABLE migrations;
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // В down ничего не делаем, так как это опасно
  }
}
