import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1737201104441 implements MigrationInterface {
    name = 'SchemaUpdate1737201104441'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "telegramId"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "telegramId" integer`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "telegramId"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "telegramId" character varying`);
    }

}
