import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1736271932978 implements MigrationInterface {
    name = 'SchemaUpdate1736271932978'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "dish_entity" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, CONSTRAINT "PK_730f91c7c494655cc12c11d8a28" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "dish_entity"`);
    }

}
