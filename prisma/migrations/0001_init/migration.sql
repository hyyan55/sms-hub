-- SMS HUB PostgreSQL Initial Migration

CREATE TABLE "countries" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "iso_code" TEXT NOT NULL,
    "calling_code" TEXT NOT NULL,
    "flag" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "providers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'unknown',
    "last_sync_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "providers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "phone_numbers" (
    "id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "country_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "masked_number" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "phone_numbers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "phone_number_id" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "sender" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "verification_code" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL,
    "content_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "admins" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'superadmin',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admins_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sync_logs" (
    "id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "numbers_fetched" INTEGER NOT NULL DEFAULT 0,
    "messages_fetched" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    CONSTRAINT "sync_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "removal_requests" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "removal_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "countries_iso_code_key" ON "countries"("iso_code");
CREATE INDEX "countries_name_idx" ON "countries"("name");
CREATE UNIQUE INDEX "providers_slug_key" ON "providers"("slug");
CREATE INDEX "providers_enabled_status_idx" ON "providers"("enabled", "status");
CREATE UNIQUE INDEX "phone_numbers_provider_id_number_key" ON "phone_numbers"("provider_id", "number");
CREATE INDEX "phone_numbers_country_id_status_idx" ON "phone_numbers"("country_id", "status");
CREATE INDEX "phone_numbers_provider_id_status_idx" ON "phone_numbers"("provider_id", "status");
CREATE INDEX "phone_numbers_last_seen_at_idx" ON "phone_numbers"("last_seen_at");
CREATE UNIQUE INDEX "messages_phone_number_id_content_hash_key" ON "messages"("phone_number_id", "content_hash");
CREATE INDEX "messages_phone_number_id_received_at_idx" ON "messages"("phone_number_id", "received_at");
CREATE INDEX "messages_received_at_idx" ON "messages"("received_at");
CREATE UNIQUE INDEX "admins_username_key" ON "admins"("username");
CREATE INDEX "sync_logs_provider_id_started_at_idx" ON "sync_logs"("provider_id", "started_at");
CREATE UNIQUE INDEX "app_settings_key_key" ON "app_settings"("key");
CREATE INDEX "removal_requests_message_id_status_idx" ON "removal_requests"("message_id", "status");

ALTER TABLE "phone_numbers" ADD CONSTRAINT "phone_numbers_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "phone_numbers" ADD CONSTRAINT "phone_numbers_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "messages" ADD CONSTRAINT "messages_phone_number_id_fkey" FOREIGN KEY ("phone_number_id") REFERENCES "phone_numbers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sync_logs" ADD CONSTRAINT "sync_logs_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "removal_requests" ADD CONSTRAINT "removal_requests_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
