-- CreateEnum
CREATE TYPE "call_outcome" AS ENUM ('GOOD', 'CONCERNS');

-- AlterTable
ALTER TABLE "researcher_settings" ADD COLUMN     "time_zone" TEXT NOT NULL DEFAULT 'Africa/Lagos';

-- CreateTable
CREATE TABLE "check_ins" (
    "id" UUID NOT NULL,
    "researcher_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "duration_min" INTEGER NOT NULL,
    "note" TEXT,
    "series_id" UUID,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_notes" (
    "check_in_id" UUID NOT NULL,
    "attended" BOOLEAN NOT NULL,
    "minutes" INTEGER NOT NULL,
    "outcome" "call_outcome",
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "call_notes_pkey" PRIMARY KEY ("check_in_id")
);

-- CreateTable
CREATE TABLE "call_feedback" (
    "check_in_id" UUID NOT NULL,
    "rating" INTEGER,
    "note" TEXT,
    "call_seconds" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "call_feedback_pkey" PRIMARY KEY ("check_in_id")
);

-- CreateIndex
CREATE INDEX "check_ins_researcher_id_starts_at_idx" ON "check_ins"("researcher_id", "starts_at");

-- CreateIndex
CREATE INDEX "check_ins_student_id_starts_at_idx" ON "check_ins"("student_id", "starts_at");

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_researcher_id_fkey" FOREIGN KEY ("researcher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_notes" ADD CONSTRAINT "call_notes_check_in_id_fkey" FOREIGN KEY ("check_in_id") REFERENCES "check_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_feedback" ADD CONSTRAINT "call_feedback_check_in_id_fkey" FOREIGN KEY ("check_in_id") REFERENCES "check_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;
