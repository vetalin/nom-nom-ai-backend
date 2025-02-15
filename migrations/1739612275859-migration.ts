import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1739612275859 implements MigrationInterface {
    name = 'Migration1739612275859'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "fingerprint"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" ADD "fingerprint" character varying`);
    }

}
