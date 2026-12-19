import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards, UseInterceptors, Patch } from '@nestjs/common';
import { AdminRole, AgentApplicationStatus, Role } from '@prisma/client';
import { StaffAuditInterceptor } from '../admin/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoles } from '../common/admin-roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { AgentApplyDto, CreateManagedFarmerDto, RejectAgentDto, SetCommissionDto, VerifyAgentDto } from './agent.dto';
import { AgentService } from './agent.service';

/** Hududiy Agent kabineti: ariza, dehqonlar, statistika. Faqat FERMER akkaunti (agent o'z fermer profili orqali e'lon joylaydi). */
@Controller('agent')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.FARMER)
export class AgentController {
  constructor(private readonly agents: AgentService) {}

  @Get('me') @Header('Cache-Control', 'no-store')
  me(@CurrentUser() user: any) { return this.agents.me(user); }

  @Post('apply')
  apply(@CurrentUser() user: any, @Body() dto: AgentApplyDto) { return this.agents.apply(user, dto); }

  @Get('farmers') @Header('Cache-Control', 'no-store')
  farmers(@CurrentUser() user: any) { return this.agents.listFarmers(user); }

  @Post('farmers')
  addFarmer(@CurrentUser() user: any, @Body() dto: CreateManagedFarmerDto) { return this.agents.createFarmer(user, dto); }

  @Get('farmers/:id') @Header('Cache-Control', 'no-store')
  farmer(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.agents.farmerDetail(user, id); }

  @Get('dashboard') @Header('Cache-Control', 'no-store')
  dashboard(@CurrentUser() user: any) { return this.agents.dashboard(user); }
}

/** Admin: agent arizalari, tasdiqlash va komissiya ulushini sozlash (SUPER_ADMIN va SAFETY_ADMIN) */
@Controller('admin/agents')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@AdminRoles(AdminRole.SAFETY_ADMIN)
@UseInterceptors(StaffAuditInterceptor)
export class AdminAgentsController {
  constructor(private readonly agents: AgentService) {}

  @Get('applications') @Header('Cache-Control', 'no-store')
  applications(@Query('status') status?: string) {
    const s = (Object.values(AgentApplicationStatus) as string[]).includes(String(status)) ? (status as AgentApplicationStatus) : undefined;
    return this.agents.applications(s);
  }

  @Post(':userId/verify') @HttpCode(200)
  verify(@CurrentUser() admin: any, @Param('userId', ParseUUIDPipe) userId: string, @Body() dto: VerifyAgentDto) { return this.agents.verify(admin.id, userId, dto.commissionRate, dto.region); }

  @Post(':userId/reject') @HttpCode(200)
  reject(@CurrentUser() admin: any, @Param('userId', ParseUUIDPipe) userId: string, @Body() dto: RejectAgentDto) { return this.agents.reject(admin.id, userId, dto.reason); }

  @Patch(':userId/commission')
  commission(@Param('userId', ParseUUIDPipe) userId: string, @Body() dto: SetCommissionDto) { return this.agents.setCommission(userId, dto.commissionRate); }

  @Post(':userId/revoke') @HttpCode(200)
  revoke(@Param('userId', ParseUUIDPipe) userId: string) { return this.agents.revoke(userId); }
}
