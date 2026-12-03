-- CreateEnum
CREATE TYPE "message_sender" AS ENUM ('STUDENT', 'RESEARCHER');

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "researcher_id" UUID NOT NULL,
    "sender" "message_sender" NOT NULL,
    "text" TEXT NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_follow_ups" (
    "researcher_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_follow_ups_pkey" PRIMARY KEY ("researcher_id","student_id")
);

-- CreateIndex
CREATE INDEX "messages_student_id_researcher_id_sent_at_idx" ON "messages"("student_id", "researcher_id", "sent_at");

-- CreateIndex
CREATE INDEX "messages_researcher_id_sent_at_idx" ON "messages"("researcher_id", "sent_at");

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_researcher_id_fkey" FOREIGN KEY ("researcher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_follow_ups" ADD CONSTRAINT "chat_follow_ups_researcher_id_fkey" FOREIGN KEY ("researcher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_follow_ups" ADD CONSTRAINT "chat_follow_ups_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
