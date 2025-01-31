import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1738345521868 implements MigrationInterface {
    name = 'SchemaUpdate1738345521868'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" ADD "imgUrl" character varying`);
        await queryRunner.query(`ALTER TABLE "dish" ADD "isImageGenerated" boolean NOT NULL DEFAULT false`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "isImageGenerated"`);
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "imgUrl"`);
    }

}
