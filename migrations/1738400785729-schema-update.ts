import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1738400785729 implements MigrationInterface {
    name = 'SchemaUpdate1738400785729'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_7491f785b9187dba0980053c351"`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d"`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ALTER COLUMN "recipeId" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ALTER COLUMN "userId" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_7491f785b9187dba0980053c351" FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d"`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" DROP CONSTRAINT "FK_7491f785b9187dba0980053c351"`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ALTER COLUMN "userId" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ALTER COLUMN "recipeId" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_6bcbbc336d5fe51ccbc818f4e5d" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recipe_chat" ADD CONSTRAINT "FK_7491f785b9187dba0980053c351" FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
