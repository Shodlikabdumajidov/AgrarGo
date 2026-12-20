import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ThrottleProfile } from '../security/throttle-profile';
import { CreateCallRequestDto } from './call-request.dto';
import { CallRequestService } from './call-request.service';

@Controller('public/call-requests')
export class CallRequestController {
  constructor(private readonly service: CallRequestService) {}

  /** Tokensiz: telefon + qisqa matn. Throttle: IP va telefon bo'yicha ('forgot' profili). */
  @Post()
  @HttpCode(200)
  @ThrottleProfile('forgot')
  create(@Body() dto: CreateCallRequestDto) {
    return this.service.create(dto);
  }
}
