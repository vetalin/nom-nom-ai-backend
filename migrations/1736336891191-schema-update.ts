import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1736336891191 implements MigrationInterface {
    name = 'SchemaUpdate1736336891191'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish_entity" ADD "ingredients" character varying NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish_entity" DROP COLUMN "ingredients"`);
    }

}
