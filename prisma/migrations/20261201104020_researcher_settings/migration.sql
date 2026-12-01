-- CreateTable
CREATE TABLE "researcher_settings" (
    "user_id" UUID NOT NULL,
    "hours" JSONB NOT NULL,
    "notify_messages" BOOLEAN NOT NULL DEFAULT true,
    "notify_calls" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "researcher_settings_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "researcher_settings" ADD CONSTRAINT "researcher_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
