import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1739700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Создаем расширение для UUID
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // Проверяем существование enum перед созданием
    await queryRunner.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_enum') THEN
          CREATE TYPE "public"."user_role_enum" AS ENUM('FREE', 'PREMIUM');
        END IF;
      END
      $$;
    `);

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
        "role" "public"."user_role_enum" NOT NULL DEFAULT 'FREE',
        "subscriptionExpiresAt" TIMESTAMP,
        CONSTRAINT "UQ_user_email" UNIQUE ("email"),
        CONSTRAINT "PK_user" PRIMARY KEY ("id")
      )
    `);

    // Создаем таблицу search
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "search" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        CONSTRAINT "PK_search" PRIMARY KEY ("id")
      )
    `);

    // Создаем таблицу dish с связью к search
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dish" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "searchId" uuid,
        CONSTRAINT "PK_dish" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dish_search" FOREIGN KEY ("searchId") 
        REFERENCES "search"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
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
        CONSTRAINT "FK_favorites_user" FOREIGN KEY ("userId") 
        REFERENCES "user"("id") ON DELETE CASCADE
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
        CONSTRAINT "FK_recipe_chat_user" FOREIGN KEY ("userId") 
        REFERENCES "user"("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "recipe_chat"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "favorites"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dish"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "search"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."user_role_enum"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
  }
}
