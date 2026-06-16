-- AlterTable
ALTER TABLE "follow_ups" ADD COLUMN     "assignedTo" TEXT,
ADD COLUMN     "outcomeHistory" JSONB;
