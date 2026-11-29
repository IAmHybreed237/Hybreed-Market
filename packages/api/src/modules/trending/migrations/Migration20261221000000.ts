import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261221000000 extends Migration {

  override async up(): Promise<void> {
    // "nice deal" badge state — written hourly with hysteresis by the
    // aggregation job, read by /store/deals as a tiny id list
    this.addSql(`create table if not exists "product_deal" ("id" text not null, "product_id" text not null, "badge" boolean not null default false, "price_index" double precision null, "badge_since" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_deal_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_deal_product" ON "product_deal" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_deal" cascade;`);
  }

}
