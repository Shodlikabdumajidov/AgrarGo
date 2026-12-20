import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UZ_PHONE_REGEX } from '../auth/dto/register-base.dto';

/** «Telefon orqali e'lon berish»: ro'yxatdan o'tmagan foydalanuvchi ham yubora oladi */
export class CreateCallRequestDto {
  @Matches(UZ_PHONE_REGEX, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" })
  phone: string;

  @IsString()
  @MinLength(3, { message: "Qaysi mahsulot va qancha ekanini yozing (masalan: Olma, 2 tonna, Samarqand)" })
  @MaxLength(500)
  text: string;

  /** Qayerdan yuborildi: site | tg | other (faqat belgi uchun) */
  @IsOptional() @IsString() @MaxLength(10)
  source?: string;

  /** Bot tuzog'i: haqiqiy foydalanuvchi bu maydonni to'ldirmaydi */
  @IsOptional() @IsString() @MaxLength(100)
  website?: string;
}
