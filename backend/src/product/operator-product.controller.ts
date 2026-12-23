import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsString, Matches, ValidateNested } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ProductService } from './product.service';

class OperatorProductDto {
  /** Fermerning telefon raqami (+998XXXXXXXXX): e'lon shu fermer nomidan, createdByType=OPERATOR bilan yaratiladi */
  @IsString() @Matches(/^\+998\d{9}$/, { message: "Telefon +998XXXXXXXXX formatida bo'lishi kerak" })
  farmerPhone!: string;
  @ValidateNested() @Type(() => CreateProductDto)
  product!: CreateProductDto;
}

/** Operator (administrator) qo'ng'iroq orqali fermer nomidan e'lon joylaydi */
@Controller('admin/operator-products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class OperatorProductController {
  constructor(private readonly products: ProductService, private readonly prisma: PrismaService) {}

  /** Operator fermerni telefon yoki ism bo'yicha qidiradi (kamida 3 belgi) */
  @Get('farmers')
  async farmers(@Query('q') q?: string) {
    const t = String(q ?? '').trim().slice(0, 40);
    if (t.length < 3) return [];
    const rows = await this.prisma.farmer.findMany({
      where: { user: { isActive: true, OR: [{ phone: { contains: t.replace(/\s/g, '') } }, { fullName: { contains: t, mode: 'insensitive' } }] } },
      take: 10, select: { farmName: true, region: true, district: true, user: { select: { fullName: true, phone: true } } },
    });
    return rows.map((r) => ({ phone: r.user.phone, fullName: r.user.fullName, farmName: r.farmName, region: r.region, district: r.district }));
  }

  @Post()
  create(@CurrentUser() u: { id: string }, @Body() dto: OperatorProductDto) {
    return this.products.createByOperator(u.id, dto.farmerPhone, dto.product);
  }
}
