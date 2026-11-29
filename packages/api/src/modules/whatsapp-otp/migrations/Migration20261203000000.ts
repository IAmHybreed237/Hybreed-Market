import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "whatsapp_otp_challenge" ("id" text not null, "phone" text not null, "code_hash" text not null, "expires_at" timestamptz not null, "attempts" integer not null default 0, "last_sent_at" timestamptz not null, "verified_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "whatsapp_otp_challenge_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_whatsapp_otp_challenge_phone" ON "whatsapp_otp_challenge" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_whatsapp_otp_challenge_deleted_at" ON "whatsapp_otp_challenge" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "whatsapp_otp_challenge" cascade;`);
  }

}
