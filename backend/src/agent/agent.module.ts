import { Global, Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AdminAgentsController, AgentController } from './agent.controller';
import { AgentNotifyService } from './agent-notify.service';
import { AgentService } from './agent.service';

/** Hududiy Agent (Proxy-Listing). Global: to'lov va qisman qabul modullari SMS xabarnomalar xizmatidan foydalanadi. */
@Global()
@Module({
  imports: [AdminModule],
  controllers: [AgentController, AdminAgentsController],
  providers: [AgentService, AgentNotifyService],
  exports: [AgentService, AgentNotifyService],
})
export class AgentModule {}
