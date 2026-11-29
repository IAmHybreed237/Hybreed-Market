import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261220000000 extends Migration {

  override async up(): Promise<void> {
    // precomputed item-to-item neighbor lists for the PDP "others are
    // buying" rail — written hourly by the aggregation job, read as a
    // single indexed lookup so recommendation never costs latency
    this.addSql(`create table if not exists "product_similarity" ("id" text not null, "product_id" text not null, "similar_ids" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_similarity_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_similarity_product" ON "product_similarity" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_similarity" cascade;`);
  }

}
