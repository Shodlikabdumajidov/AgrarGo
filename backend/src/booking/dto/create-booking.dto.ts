import { PackagingKind } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, MaxLength } from 'class-validator';

export class CreateBookingDto {
  @IsUUID(undefined, { message: "E'lon identifikatori noto'g'ri" })
  productId: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: "Miqdor raqam bo'lishi kerak (kg)" })
  @IsPositive({ message: "Miqdor 0 dan katta bo'lishi kerak" })
  @Max(9_999_999_999)
  quantityKg: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;

  /** Xaridor tanlagan qadoq: narx shu qadoq narxida qotiriladi (e'londa shu qadoq narxi bo'lsa) */
  @IsOptional()
  @IsEnum(PackagingKind)
  packagingKind?: PackagingKind;

  /** Shoshilinch bron: haydovchilarga "Favqulodda yordamchi" badji uchun hisoblanadi */
  @IsOptional()
  @IsBoolean()
  urgent?: boolean;

  /** Hamkor 2+ qizil yulduzga ega bo'lsa, DQQ ogohlantirishi tasdiqlangani */
  @IsOptional()
  @IsBoolean()
  acknowledgeRisk?: boolean;
}
