import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1739291470458 implements MigrationInterface {
    name = 'Migration1739291470458'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" DROP CONSTRAINT "FK_dish_search"`);
        await queryRunner.query(`ALTER TABLE "dish" DROP COLUMN "query"`);
        await queryRunner.query(`ALTER TABLE "dish" ADD CONSTRAINT "FK_8d340d94d412bd25f757f37a939" FOREIGN KEY ("searchId") REFERENCES "search"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "dish" DROP CONSTRAINT "FK_8d340d94d412bd25f757f37a939"`);
        await queryRunner.query(`ALTER TABLE "dish" ADD "query" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "dish" ADD CONSTRAINT "FK_dish_search" FOREIGN KEY ("searchId") REFERENCES "search"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

}
