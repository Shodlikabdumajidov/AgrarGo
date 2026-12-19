import { TareType } from '@prisma/client';
import { IsEnum, IsInt, IsUUID, Max, Min } from 'class-validator';

export class CreateTareRentalDto {
  @IsEnum(TareType, { message: "Tara turi noto'g'ri" })
  tareType: TareType;

  @IsInt({ message: "Miqdor butun son bo'lishi kerak" }) @Min(1) @Max(100000)
  quantity: number;

  @IsInt({ message: "Ijara muddati butun son (kun)" }) @Min(1) @Max(365)
  rentalDays: number;

  @IsUUID(undefined, { message: "Tara beruvchi noto'g'ri" })
  providerId: string;
}

export class CloseTareDto {
  @IsEnum(['RETURNED', 'DAMAGED'], { message: 'RETURNED yoki DAMAGED' })
  outcome: 'RETURNED' | 'DAMAGED';
}
