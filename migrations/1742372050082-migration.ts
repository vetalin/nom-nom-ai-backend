import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1742372050082 implements MigrationInterface {
    name = 'Migration1742372050082'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" ADD "fixedSubscriptionPrice" numeric(10,2)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "fixedSubscriptionPrice"`);
    }

}
