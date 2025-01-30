import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1738216620583 implements MigrationInterface {
    name = 'SchemaUpdate1738216620583'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search" RENAME COLUMN "latinText" TO "uriText"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search" RENAME COLUMN "uriText" TO "latinText"`);
    }

}
