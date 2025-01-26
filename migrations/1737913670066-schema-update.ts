import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1737913670066 implements MigrationInterface {
    name = 'SchemaUpdate1737913670066'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search" ADD "reason" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search" DROP COLUMN "reason"`);
    }

}
