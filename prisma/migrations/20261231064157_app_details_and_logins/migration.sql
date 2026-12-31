-- CreateTable
CREATE TABLE "app_detail" (
    "client_id" TEXT NOT NULL,
    "description" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "logo" BYTEA,
    "logo_at" TIMESTAMPTZ,

    CONSTRAINT "app_detail_pkey" PRIMARY KEY ("client_id")
);

-- CreateTable
CREATE TABLE "login_log" (
    "id" BIGSERIAL NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "user_agent" TEXT,

    CONSTRAINT "login_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_log_user_id_at_idx" ON "login_log"("user_id", "at");

-- CreateIndex
CREATE INDEX "login_log_at_idx" ON "login_log"("at");

-- AddForeignKey
ALTER TABLE "app_detail" ADD CONSTRAINT "app_detail_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauthClient"("clientId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_log" ADD CONSTRAINT "login_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- These were in the code until now.
INSERT INTO "app_detail" ("client_id", "description")
SELECT "clientId", "known"."text" FROM "oauthClient" JOIN (VALUES
    ('kinara', 'Kinerja dan aktivitas'),
    ('menara', 'Kepegawaian'),
    ('suaraku', 'Tiket dan usulan'),
    ('sigura', 'Peta dan data spasial'),
    ('new-reminder', 'Pengingat WhatsApp, khusus pengelola')
) AS "known" ("id", "text") ON "known"."id" = "clientId";
