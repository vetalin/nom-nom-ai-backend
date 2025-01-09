import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1736454880028 implements MigrationInterface {
    name = 'SchemaUpdate1736454880028'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "recipe_entity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "recipe" character varying NOT NULL, "dishId" uuid, CONSTRAINT "REL_08f742fff628083f294baf51a1" UNIQUE ("dishId"), CONSTRAINT "PK_dff5f6e950c25a6342d6181fe60" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "recipe_entity" ADD CONSTRAINT "FK_08f742fff628083f294baf51a1f" FOREIGN KEY ("dishId") REFERENCES "dish_entity"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recipe_entity" DROP CONSTRAINT "FK_08f742fff628083f294baf51a1f"`);
        await queryRunner.query(`DROP TABLE "recipe_entity"`);
    }

}
