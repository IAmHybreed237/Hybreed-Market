import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "seller_application" ("id" text not null, "customer_id" text not null, "business_name" text not null, "what_they_sell" text not null, "city" text not null, "channel" text not null, "visit_location" text null, "preferred_day" timestamptz null, "preferred_slot" text null, "has_physical_shop" boolean not null default false, "contact_phone" text null, "status" text not null default 'new', "scheduled_at" timestamptz null, "agent_notes" text null, "seller_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "seller_application_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_seller_application_customer_id" ON "seller_application" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_seller_application_status" ON "seller_application" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_seller_application_deleted_at" ON "seller_application" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "seller_application" cascade;`);
  }

}
