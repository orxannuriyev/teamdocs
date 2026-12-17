-- CreateEnum
CREATE TYPE "ShareRole" AS ENUM ('VIEWER', 'EDITOR');

-- AlterTable: existing shares keep the edit access they already had.
ALTER TABLE "DocumentShare" ADD COLUMN "role" "ShareRole" NOT NULL DEFAULT 'EDITOR';
