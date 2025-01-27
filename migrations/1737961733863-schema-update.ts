import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1737961733863 implements MigrationInterface {
    name = 'SchemaUpdate1737961733863'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" ADD "calories" integer`);
        await queryRunner.query(`ALTER TABLE "dish" ADD "cookingTimeSeconds" integer`);
        await queryRunner.query(`ALTER TABLE "dish" ADD "difficultyLevel" integer`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "difficultyLevel"`);
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "cookingTimeSeconds"`);
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "calories"`);
    }

}
