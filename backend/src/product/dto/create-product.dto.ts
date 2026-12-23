import { DeliveryPayer, PackagingKind, PackagingType, StdQualityGrade } from '@prisma/client';
import { IsBoolean, IsDateString, IsEnum, IsIn, IsInt, IsUUID, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @MinLength(2, { message: "Mahsulot nomi kamida 2 ta belgidan iborat bo'lishi kerak" })
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(2, { message: 'Kategoriyani kiriting' })
  @MaxLength(50)
  category: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: "Vazn raqam bo'lishi kerak (kg)" })
  @IsPositive({ message: "Vazn 0 dan katta bo'lishi kerak" })
  @Max(9_999_999_999)
  quantityKg: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: "Narx raqam bo'lishi kerak (so'm)" })
  @IsPositive({ message: "Narx 0 dan katta bo'lishi kerak" })
  @Max(9_999_999_999)
  pricePerKg: number;

  /** Sotuv qadog'i: BAG (oddiy qop) | CRATE (oddiy yashik) | STANDARD_CRATE (standart yashik). QR-pasport faqat STANDARD_CRATE uchun */
  @IsOptional()
  @IsEnum(PackagingKind, { message: "Qadoq turi BAG, CRATE yoki STANDARD_CRATE bo'lishi kerak" })
  packagingKind?: PackagingKind;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(9_999_999_999)
  priceBagPerKg?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(9_999_999_999)
  priceCratePerKg?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(9_999_999_999)
  priceStdCratePerKg?: number;

  @IsOptional()
  @IsDateString({}, { message: "O'rim-yig'im sanasi YYYY-MM-DD formatida bo'lishi kerak" })
  harvestDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  // Yetkazib berish kimning hisobidan: BUYER (narxga qo'shiladi, standart) yoki FARMER (fermer oladigan summadan ushlanadi)
  @IsOptional()
  @IsEnum(DeliveryPayer, { message: "Yetkazib berish to'lovchisi BUYER yoki FARMER bo'lishi kerak" })
  deliveryPayer?: DeliveryPayer;

  // Sotuv birligi: yashik yoki qop (narx va miqdor baribir kg bilan saqlanadi; bular kartochkada dehqon kiritgan birlikni ko'rsatish uchun)
  @IsOptional() @IsIn(['YASHIK', 'QOP'], { message: "Sotuv birligi YASHIK yoki QOP bo'lishi kerak" })
  saleUnit?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(2000)
  unitWeightKg?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(9_999_999_999)
  unitPrice?: number;

  // ---- Raqamli Metrologiya va Standartlashtirish Pasporti (hammasi ixtiyoriy) ----
  // GOST 8.417 (SI): faqat kg / tonna; kalibr faqat mm. Nostandart birliklar ("qop", "chelak") 400 qaytaradi.
  @IsOptional() @IsString() @MaxLength(20)
  weightUnit?: string;

  @IsOptional() @IsString() @MaxLength(20)
  caliberUnit?: string;

  @IsOptional() @IsEnum(StdQualityGrade, { message: "Nav OLIY (PREMIUM), 1-nav (FIRST) yoki 2-nav (SECOND) bo'lishi kerak" })
  qualityGrade?: StdQualityGrade;

  @IsOptional() @IsInt({ message: "Kalibr butun son bo'lishi kerak (mm)" }) @Min(10) @Max(300)
  caliberMm?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(10)
  defectPercent?: number;

  @IsOptional() @IsString() @MaxLength(30)
  recommendedTempC?: string;

  @IsOptional() @IsEnum(PackagingType, { message: "Qadoq turi noto'g'ri" })
  packagingType?: PackagingType;

  @IsOptional() @IsInt({ message: "Yashiklar soni butun son bo'lishi kerak" }) @Min(0) @Max(100000)
  crateCount?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }, { message: "Brutto vazn raqam bo'lishi kerak (kg)" }) @IsPositive() @Max(9_999_999_999)
  grossWeightKg?: number;

  @IsOptional() @IsString() @MaxLength(40)
  scaleCertNumber?: string;

  // Hududiy Agent rejimi: hosilning haqiqiy egasi (agentning ManagedFarmer yozuvi). Faqat tasdiqlangan agent yubora oladi.
  @IsOptional()
  @IsUUID('4', { message: "Dehqon identifikatori noto'g'ri" })
  managedFarmerId?: string;

  // ---- Pre-Harvest (forvard shartnoma): hosil pishmasdan oldin sotish ----
  @IsOptional()
  @IsBoolean()
  isPreHarvest?: boolean;

  @IsOptional()
  @IsDateString({}, { message: "Kutilayotgan hosil sanasi YYYY-MM-DD formatida bo'lishi kerak" })
  expectedHarvestDate?: string;

  @IsOptional()
  @IsInt({ message: "Avans foizi butun son bo'lishi kerak" })
  @Min(10, { message: "Avans kamida 10% bo'lishi kerak" })
  @Max(30, { message: "Avans ko'pi bilan 30% bo'lishi mumkin" })
  advancePercent?: number;
}
