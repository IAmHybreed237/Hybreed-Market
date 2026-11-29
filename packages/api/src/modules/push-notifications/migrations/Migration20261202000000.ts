import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "push_subscription" add column if not exists "seller_id" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_push_subscription_seller_id" ON "push_subscription" ("seller_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "push_subscription" drop column if exists "seller_id";`);
  }

}
