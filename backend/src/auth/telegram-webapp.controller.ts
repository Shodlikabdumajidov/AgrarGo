import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { TelegramWebAppAuthDto } from './dto/telegram-webapp.dto';

/** Telegram Mini App avtorizatsiyasi: `POST /telegram/webapp/auth { initData }` → JWT (parolsiz) */
@Controller('telegram/webapp')
export class TelegramWebAppController {
  constructor(private readonly auth: AuthService) {}

  @Post('auth')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  login(@Body() dto: TelegramWebAppAuthDto) { return this.auth.loginByTelegramInitData(dto.initData); }
}
