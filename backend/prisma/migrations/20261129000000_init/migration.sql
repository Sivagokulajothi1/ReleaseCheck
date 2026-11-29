-- CreateTable
CREATE TABLE "releases" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "release_date" TIMESTAMP(3) NOT NULL,
    "additional_info" TEXT,
    "completed_steps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "releases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_releases_release_date" ON "releases"("release_date" DESC);

-- CreateIndex
CREATE INDEX "idx_releases_created_at" ON "releases"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_releases_name" ON "releases"("name");
