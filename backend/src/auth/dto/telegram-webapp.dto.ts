import { IsString, MaxLength, MinLength } from 'class-validator';

export class TelegramWebAppAuthDto {
  /** window.Telegram.WebApp.initData (imzolangan so'rov qatori) */
  @IsString() @MinLength(20) @MaxLength(8192)
  initData!: string;
}
