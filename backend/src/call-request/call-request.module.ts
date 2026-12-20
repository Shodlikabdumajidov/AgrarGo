import { Module } from '@nestjs/common';
import { CallRequestController } from './call-request.controller';
import { CallRequestService } from './call-request.service';

@Module({ controllers: [CallRequestController], providers: [CallRequestService] })
export class CallRequestModule {}
