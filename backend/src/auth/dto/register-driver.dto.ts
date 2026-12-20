import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsPositive, IsString, Matches, Max, MaxLength, MinLength } from 'class-validator';
import { IsStrongPassword } from '../password/password-policy';
import { UZ_PHONE_REGEX } from './register-base.dto';

/** Davlat raqami: faqat KATTA lotin harflari va raqamlar. 01A777AA (jismoniy) yoki 70777AAA (yuridik) */
export const PLATE_REGEX = /^\d{2}(?:[A-Z]\d{3}[A-Z]{2}|\d{3}[A-Z]{3})$/;
export const normalizePlate = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : value);

/** Haydovchi (soddalashtirilgan): majburiy faqat ism va telefon; mashina ma'lumotlari keyin profilda to'ldiriladi. */
export class RegisterDriverDto {
  @Matches(UZ_PHONE_REGEX, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" })
  phone: string;

  @IsOptional()
  @IsStrongPassword()
  password?: string;

  @IsString()
  @MinLength(2)
  fullName: string;

  @IsOptional() @IsString() @MaxLength(100)
  otpToken?: string;

  @IsOptional() @IsBoolean()
  acceptOffer?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Transport turini kiriting' })
  vehicleType?: string;

  @IsOptional()
  @Transform(normalizePlate)
  @Matches(PLATE_REGEX, { message: "Davlat raqami noto'g'ri: faqat KATTA lotin harflari va raqamlar (masalan, 01A777AA yoki 70777AAA)" })
  plateNumber?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "Yuk sig'imi raqam bo'lishi kerak (kg)" })
  @IsPositive({ message: "Yuk sig'imi 0 dan katta bo'lishi kerak" })
  @Max(1_000_000)
  capacityKg?: number;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  licenseNumber?: string;
}
