import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1739700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create extension for UUID
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // Check if enum exists before creating
    await queryRunner.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_enum') THEN
          CREATE TYPE "public"."user_role_enum" AS ENUM('FREE', 'PREMIUM');
        END IF;
      END
      $$;
    `);

    // Create user table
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

    // Create search table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "search" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "text" character varying NOT NULL,
        "uriText" character varying NOT NULL,
        "valid" boolean NOT NULL,
        "view" character varying NOT NULL,
        "reason" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_search" PRIMARY KEY ("id")
      )
    `);

    // Create dish table with relationship to search
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dish" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying NOT NULL,
        "ingredients" character varying NOT NULL,
        "calories" integer,
        "cookingTimeSeconds" integer,
        "difficultyLevel" integer,
        "imgUrl" character varying,
        "isImageGenerated" boolean NOT NULL DEFAULT false,
        "searchId" uuid,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dish" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dish_search" FOREIGN KEY ("searchId") 
        REFERENCES "search"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);

    // Create recipe table with relationship to dish
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "recipe" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "dishId" uuid,
        "recipe" character varying NOT NULL,
        CONSTRAINT "PK_recipe" PRIMARY KEY ("id"),
        CONSTRAINT "FK_recipe_dish" FOREIGN KEY ("dishId") 
        REFERENCES "dish"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
        CONSTRAINT "UQ_recipe_dishId" UNIQUE ("dishId")
      )
    `);

    // Create favorites table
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

    // Create recipe_chat table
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
    await queryRunner.query(`DROP TABLE IF EXISTS "recipe"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dish"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "search"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."user_role_enum"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
  }
}
