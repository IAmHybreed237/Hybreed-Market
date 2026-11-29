import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261207000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "pickup_customer_state" ("id" text not null, "customer_id" text not null, "epoch" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_customer_state_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_customer_state_customer_id_unique" ON "pickup_customer_state" ("customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "pickup_code" ("id" text not null, "customer_id" text not null, "day" text not null, "code" text not null, "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_code_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_code_customer_day_unique" ON "pickup_code" ("customer_id", "day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_code_day_code_unique" ON "pickup_code" ("day", "code") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "pickup_handover" ("id" text not null, "order_id" text not null, "order_group_id" text not null, "customer_id" text not null, "method" text not null, "redeemed_by" text null, "agent_note" text null, "redeemed_at" timestamptz not null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_handover_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_handover_order_id_unique" ON "pickup_handover" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_handover_customer_id" ON "pickup_handover" ("customer_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "pickup_handover" cascade;`);
    this.addSql(`drop table if exists "pickup_code" cascade;`);
    this.addSql(`drop table if exists "pickup_customer_state" cascade;`);
  }

}
