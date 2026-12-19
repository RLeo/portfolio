-- AlterTable
ALTER TABLE "one_time_tokens" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0;
-- Links from the earlier version do not work with codes. Whoever has not confirmed yet registers again.
DELETE FROM "one_time_tokens";