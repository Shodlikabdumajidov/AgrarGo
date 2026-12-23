import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsString, Matches, ValidateNested } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateProductDto } from './dto/create-product.dto';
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
  constructor(private readonly products: ProductService) {}

  @Post()
  create(@CurrentUser() u: { id: string }, @Body() dto: OperatorProductDto) {
    return this.products.createByOperator(u.id, dto.farmerPhone, dto.product);
  }
}
