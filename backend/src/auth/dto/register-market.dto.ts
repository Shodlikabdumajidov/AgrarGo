import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsPositive, IsString, Matches, Max, MaxLength, MinLength } from 'class-validator';
import { IsStrongPassword } from '../password/password-policy';
import { UZ_PHONE_REGEX } from './register-base.dto';

/** Market (soddalashtirilgan): majburiy faqat mas'ul shaxs ismi va telefon. */
export class RegisterMarketDto {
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

  @IsOptional() @IsString() @MinLength(2, { message: 'Kompaniya nomini kiriting' })
  companyName?: string;

  @IsOptional() @IsString()
  region?: string;

  @IsOptional() @IsString()
  district?: string;

  @IsOptional() @IsString()
  address?: string;

  @IsOptional()
  @Matches(/^\d{9}$/, { message: "STIR 9 ta raqamdan iborat bo'lishi kerak" })
  stir?: string;
}
