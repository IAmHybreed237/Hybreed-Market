import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261115000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "site_flag" ("id" text not null, "key" text not null, "enabled" boolean not null default false, "payload" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "site_flag_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_site_flag_key" ON "site_flag" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_flag_deleted_at" ON "site_flag" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`INSERT INTO "site_flag" ("id", "key", "enabled", "payload", "created_at", "updated_at") SELECT 'sf_black_friday', 'black_friday', true, '{"label":"Black Friday","image":"/images/banners/black-friday.png"}'::jsonb, now(), now() WHERE NOT EXISTS (SELECT 1 FROM "site_flag" WHERE "key" = 'black_friday');`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "site_flag" cascade;`);
  }

}
