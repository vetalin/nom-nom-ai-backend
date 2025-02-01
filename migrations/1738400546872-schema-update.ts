import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1738400546872 implements MigrationInterface {
    name = 'SchemaUpdate1738400546872'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "recipe_chat" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "messages" jsonb NOT NULL, "recipeId" uuid, "userId" uuid, CONSTRAINT "PK_06f6d9ecfca8040918cdf33c245" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_7491f785b9187dba0980053c351" FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d"`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_7491f785b9187dba0980053c351"`);
        await queryRunner.query(`DROP TABLE "recipe_chat"`);
    }

}
