import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261120000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "auction_comment" ("id" text not null, "auction_id" text not null, "customer_id" text not null, "author_name" text not null, "parent_id" text null, "body" text not null, "status" text check ("status" in ('visible', 'removed')) not null default 'visible', "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "auction_comment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auction_comment_deleted_at" ON "auction_comment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auction_comment_auction_id" ON "auction_comment" ("auction_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_auction_comment_customer_id" ON "auction_comment" ("customer_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "auction_comment" cascade;`);
  }

}
