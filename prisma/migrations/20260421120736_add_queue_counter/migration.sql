-- CreateTable
CREATE TABLE "clinic_daily_queue_counters" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "currentNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "clinic_daily_queue_counters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clinic_daily_queue_counters_clinicId_doctorId_date_key" ON "clinic_daily_queue_counters"("clinicId", "doctorId", "date");

-- AddForeignKey
ALTER TABLE "clinic_daily_queue_counters" ADD CONSTRAINT "clinic_daily_queue_counters_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
