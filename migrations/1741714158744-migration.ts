import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1741714158744 implements MigrationInterface {
    name = 'Migration1741714158744'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."payment_status_enum" AS ENUM('pending', 'succeeded', 'canceled', 'waiting_for_capture', 'failed')`);
        await queryRunner.query(`CREATE TYPE "public"."payment_type_enum" AS ENUM('premium_monthly')`);
        await queryRunner.query(`CREATE TABLE "payment" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "paymentId" character varying NOT NULL, "status" "public"."payment_status_enum" NOT NULL DEFAULT 'pending', "type" "public"."payment_type_enum" NOT NULL DEFAULT 'premium_monthly', "amount" numeric(10,2) NOT NULL, "paymentUrl" character varying, "description" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "paidAt" TIMESTAMP, "metadata" jsonb, CONSTRAINT "PK_fcaec7df5adf9cac408c686b2ab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "payment" ADD CONSTRAINT "FK_b046318e0b341a7f72110b75857" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "payment" DROP CONSTRAINT "FK_b046318e0b341a7f72110b75857"`);
        await queryRunner.query(`DROP TABLE "payment"`);
        await queryRunner.query(`DROP TYPE "public"."payment_type_enum"`);
        await queryRunner.query(`DROP TYPE "public"."payment_status_enum"`);
    }

}
