import { Transform } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { UZ_PHONE_REGEX } from '../auth/dto/register-base.dto';
import { AGENT_RATE_MAX, AGENT_RATE_MIN } from '../payment/escrow-math';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class AgentApplyDto {
  @Transform(trim) @IsString() @MinLength(3, { message: 'Tuman / hududni kiriting' }) @MaxLength(120)
  region: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  documentInfo?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  experience?: string;
}

export class CreateManagedFarmerDto {
  @Transform(trim) @IsString() @MinLength(3, { message: "Dehqonning F.I.Sh. ni kiriting" }) @MaxLength(120)
  fullName: string;

  @Matches(UZ_PHONE_REGEX, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" })
  phone: string;

  @Transform(trim) @IsString() @MinLength(2, { message: 'Qishloq / mahalla nomini kiriting' }) @MaxLength(120)
  village: string;

  @Transform(trim) @IsString() @MinLength(9, { message: "Karta yoki telefon raqamini kiriting" }) @MaxLength(32)
  payoutCardOrPhone: string;

  @IsOptional() @IsIn(['uz', 'ru', 'en'])
  language?: string;
}

export class VerifyAgentDto {
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(AGENT_RATE_MIN, { message: "Komissiya ulushi 0.5% dan kam bo'lmasligi kerak" }) @Max(AGENT_RATE_MAX, { message: "Komissiya ulushi 5% dan oshmasligi kerak" })
  commissionRate: number;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  region?: string;
}

export class SetCommissionDto {
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(AGENT_RATE_MIN, { message: "Komissiya ulushi 0.5% dan kam bo'lmasligi kerak" }) @Max(AGENT_RATE_MAX, { message: "Komissiya ulushi 5% dan oshmasligi kerak" })
  commissionRate: number;
}

export class RejectAgentDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  reason?: string;
}
