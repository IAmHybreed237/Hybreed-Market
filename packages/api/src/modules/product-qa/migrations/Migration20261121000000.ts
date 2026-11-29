import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261121000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "product_question" add column if not exists "seller_id" text null, add column if not exists "answered_by" text check ("answered_by" in ('seller', 'admin')) null, add column if not exists "escalated_at" timestamptz null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_question_seller_id" ON "product_question" ("seller_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "product_question" drop column if exists "escalated_at", drop column if exists "answered_by", drop column if exists "seller_id";`);
  }

}
