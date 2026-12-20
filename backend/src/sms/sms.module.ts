import { Global, Module } from '@nestjs/common';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { TELEGRAM_API, TelegramApi } from '../telegram/telegram-api';
import { TelegramModule } from '../telegram/telegram.module';
import { SMS_PROVIDER, SimulatedSmsProvider } from './sms-provider';
import { TelegramSmsProvider } from './telegram-sms-provider';

@Global()
@Module({
  imports: [TelegramModule], // TELEGRAM_API shu moduldan eksport qilinadi
  providers: [
    // SMS_PROVIDER=telegram (asosiy): bepul Telegram bot. Aks holda simulyatsiya (faqat demo/test)
    {
      provide: SMS_PROVIDER,
      inject: [APP_ENV, PrismaService, TELEGRAM_API],
      useFactory: (env: AppEnv, prisma: PrismaService, api: TelegramApi | null) =>
        env.SMS_PROVIDER === 'telegram' && api ? new TelegramSmsProvider(prisma, api) : new SimulatedSmsProvider(env.NODE_ENV !== 'production'),
    },
  ],
  exports: [SMS_PROVIDER],
})
export class SmsModule {}
