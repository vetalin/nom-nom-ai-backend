import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1736334859508 implements MigrationInterface {
    name = 'SchemaUpdate1736334859508'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish_entity" ADD "query" character varying NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish_entity" DROP COLUMN "query"`);
    }

}
