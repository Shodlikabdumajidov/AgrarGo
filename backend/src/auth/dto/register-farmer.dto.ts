import { IsBoolean, IsNumber, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UZ_PHONE_REGEX } from './register-base.dto';
import { IsStrongPassword } from '../password/password-policy';

export { UZ_PHONE_REGEX } from './register-base.dto';

/**
 * Fermer ro'yxatdan o'tishi (soddalashtirilgan): majburiy faqat ism va telefon (+ SMS kod).
 * Xo'jalik nomi, hudud, parol va boshqalar ixtiyoriy: bo'sh bo'lsa xo'jalik nomi = ism, hudud bo'sh,
 * parol esa tasodifiy qo'yiladi (keyin «Parolni unutdingizmi?» orqali SMS kod bilan yangisi o'rnatiladi).
 */
export class RegisterFarmerDto {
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
  @MinLength(2)
  farmName?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;

  // STIR ixtiyoriy: isVerified bosqichida to'ldiriladi
  @IsOptional()
  @Matches(/^\d{9}$/, { message: "STIR 9 ta raqamdan iborat bo'lishi kerak" })
  stir?: string;
}
