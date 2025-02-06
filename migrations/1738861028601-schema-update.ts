import { MigrationInterface, QueryRunner } from 'typeorm';

export class SchemaUpdate1738861028601 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Создаем таблицу user
    await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "user" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "email" character varying,
                "password" character varying,
                "username" character varying,
                "firstName" character varying,
                "lastName" character varying,
                "photoUrl" character varying,
                "telegramId" integer,
                "isEmailVerified" boolean NOT NULL DEFAULT false,
                "verificationCode" character varying,
                "verificationCodeExpires" TIMESTAMP,
                "resetPasswordToken" character varying,
                "resetPasswordExpires" TIMESTAMP,
                CONSTRAINT "UQ_user_email" UNIQUE ("email"),
                CONSTRAINT "PK_user" PRIMARY KEY ("id")
            )
        `);

    // Создаем таблицу favorites
    await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "favorites" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "userId" uuid NOT NULL,
                "dishId" uuid NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_favorites" PRIMARY KEY ("id"),
                CONSTRAINT "FK_favorites_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
            )
        `);

    // Создаем таблицу recipe_chat
    await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "recipe_chat" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "userId" uuid NOT NULL,
                "messages" jsonb NOT NULL DEFAULT '[]',
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_recipe_chat" PRIMARY KEY ("id"),
                CONSTRAINT "FK_recipe_chat_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
            )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "recipe_chat"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "favorites"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user"`);
  }
}
