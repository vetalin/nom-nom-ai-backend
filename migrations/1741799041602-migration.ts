import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1741799041602 implements MigrationInterface {
    name = 'Migration1741799041602'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" ADD "paymentMethodId" character varying`);
        await queryRunner.query(`ALTER TABLE "user" ADD "paymentMethodInfo" character varying`);
        await queryRunner.query(`ALTER TABLE "user" ADD "autoRenewalEnabled" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "user" ADD "nextPaymentDate" TIMESTAMP`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "nextPaymentDate"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "autoRenewalEnabled"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "paymentMethodInfo"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "paymentMethodId"`);
    }

}
