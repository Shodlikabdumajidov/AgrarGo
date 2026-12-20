-- Sotuv birligi (yashik / qop): faqat ko'rsatish uchun, hisob-kitob kg bo'yicha
ALTER TABLE "Product" ADD COLUMN "saleUnit" TEXT;
ALTER TABLE "Product" ADD COLUMN "unitWeightKg" DECIMAL(8,2);
ALTER TABLE "Product" ADD COLUMN "unitPrice" DECIMAL(14,2);
