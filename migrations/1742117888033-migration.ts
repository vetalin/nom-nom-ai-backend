import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1742117888033 implements MigrationInterface {
    name = 'Migration1742117888033'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "favorites" DROP CONSTRAINT "FK_favorites_dish"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "favorites" ADD CONSTRAINT "FK_favorites_dish" FOREIGN KEY ("dishId") REFERENCES "dish"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
