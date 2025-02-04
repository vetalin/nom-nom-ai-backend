import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1738602939931 implements MigrationInterface {
    name = 'SchemaUpdate1738602939931'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "favorites" DROP CONSTRAINT "FK_13469711425f498cae5e6faa6a8"`);
        await queryRunner.query(`ALTER TABLE "favorites" DROP CONSTRAINT "UQ_9d78e74219d7b9588440208b5bf"`);
        await queryRunner.query(`ALTER TABLE "favorites" RENAME COLUMN "recipeId" TO "dishId"`);
        await queryRunner.query(`ALTER TABLE "favorites" ADD CONSTRAINT "UQ_3393603cb19e861d597c30f6a42" UNIQUE ("userId", "dishId")`);
        await queryRunner.query(`ALTER TABLE "favorites" ADD CONSTRAINT "FK_3deaa7eddf148c1ee895b7232a8" FOREIGN KEY ("dishId") REFERENCES "dish"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "favorites" DROP CONSTRAINT "FK_3deaa7eddf148c1ee895b7232a8"`);
        await queryRunner.query(`ALTER TABLE "favorites" DROP CONSTRAINT "UQ_3393603cb19e861d597c30f6a42"`);
        await queryRunner.query(`ALTER TABLE "favorites" RENAME COLUMN "dishId" TO "recipeId"`);
        await queryRunner.query(`ALTER TABLE "favorites" ADD CONSTRAINT "UQ_9d78e74219d7b9588440208b5bf" UNIQUE ("userId", "recipeId")`);
        await queryRunner.query(`ALTER TABLE "favorites" ADD CONSTRAINT "FK_13469711425f498cae5e6faa6a8" FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
