import { RejectionReason } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, IsBoolean, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const bool = ({ value }: { value: unknown }) => (value === 'true' || value === '1' || value === true ? true : value === 'false' || value === '0' || value === false ? false : value);

/** multipart/form-data: maydonlar matn bo'lib keladi (Type bilan songa aylantiriladi), rasmlar `photos` fayllari */
export class PartialAcceptDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }, { message: "Qabul qilingan miqdor raqam bo'lishi kerak (kg)" }) @Min(0, { message: "Qabul qilingan miqdor manfiy bo'lmasligi kerak" })
  acceptedQuantity!: number;

  @IsEnum(RejectionReason, { message: 'Sabab: DAMAGED_IN_TRANSIT, LOW_QUALITY yoki SHORTAGE' })
  rejectionReason!: RejectionReason;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  comment?: string;

  /** Xaridorning qabul PIN-kodi (4 xonali): shu yukni haqiqatan qabul qilayotganini tasdiqlaydi */
  @Transform(trim) @Matches(/^\d{4}$/, { message: "PIN-kod 4 xonali raqam bo'lishi kerak" })
  pin!: string;
}

export class PartialPreviewQuery {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(0)
  acceptedQuantity!: number;

  @IsEnum(RejectionReason)
  rejectionReason!: RejectionReason;
}

export class PartialDisputeDto {
  @IsOptional() @Transform(trim) @IsString() @Length(0, 500)
  note?: string;
}

export class ResolveDisputeDto {
  /** Fermer ulushi (mahsulot summasidan, %). NIZOLI (DISPUTED) bitim uchun majburiy */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100)
  farmerPercent?: number;

  /** Zarar haydovchi aybi bilanmi: true — ushlanma xaridorga qaytadi, false — haydovchiga o'tadi (standart) */
  @IsOptional() @Transform(bool) @IsBoolean()
  driverFault?: boolean;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  note?: string;
}
