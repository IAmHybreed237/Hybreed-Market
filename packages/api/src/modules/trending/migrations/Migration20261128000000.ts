import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261128000000 extends Migration {

  override async up(): Promise<void> {
    // extend the events table for full behavioral tracking
    this.addSql(`alter table if exists "trending_event" add column if not exists "device_id" text null;`);
    this.addSql(`alter table if exists "trending_event" add column if not exists "seller_id" text null;`);
    this.addSql(`alter table if exists "trending_event" add column if not exists "city" text null;`);
    this.addSql(`alter table if exists "trending_event" add column if not exists "weight" double precision null;`);
    this.addSql(`alter table if exists "trending_event" add column if not exists "price" double precision null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_trending_event_customer" ON "trending_event" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_trending_event_device" ON "trending_event" ("device_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_trending_event_product" ON "trending_event" ("product_id") WHERE deleted_at IS NULL;`);

    // compressed per-actor interest profiles — the only thing read in the request path
    this.addSql(`create table if not exists "interest_profile" ("id" text not null, "actor_id" text not null, "category_scores" jsonb null, "seller_scores" jsonb null, "product_scores" jsonb null, "price_stats" jsonb null, "search_terms" jsonb null, "city" text null, "events_count" integer not null default 0, "last_active_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "interest_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_interest_profile_actor" ON "interest_profile" ("actor_id") WHERE deleted_at IS NULL;`);

    // precomputed per-product engagement stats
    this.addSql(`create table if not exists "product_stats" ("id" text not null, "product_id" text not null, "views" integer not null default 0, "likes" integer not null default 0, "cart_adds" integer not null default 0, "purchases" integer not null default 0, "impressions" integer not null default 0, "quality" double precision not null default 0, "city_counts" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_stats_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_stats_product" ON "product_stats" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "interest_profile" cascade;`);
    this.addSql(`drop table if exists "product_stats" cascade;`);
    this.addSql(`alter table if exists "trending_event" drop column if exists "device_id";`);
    this.addSql(`alter table if exists "trending_event" drop column if exists "seller_id";`);
    this.addSql(`alter table if exists "trending_event" drop column if exists "city";`);
    this.addSql(`alter table if exists "trending_event" drop column if exists "weight";`);
    this.addSql(`alter table if exists "trending_event" drop column if exists "price";`);
  }

}
