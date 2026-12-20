-- E'lon ko'rishlar soni va takrorlanmaslik jadvali
ALTER TABLE "Product" ADD COLUMN "viewsCount" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "ProductView" (
    "productId" TEXT NOT NULL,
    "viewerKey" TEXT NOT NULL,
    "lastViewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductView_pkey" PRIMARY KEY ("productId","viewerKey")
);

CREATE INDEX "ProductView_lastViewedAt_idx" ON "ProductView"("lastViewedAt");

ALTER TABLE "ProductView" ADD CONSTRAINT "ProductView_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
