import {
  Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Role } from '@prisma/client';
import { OfferAcceptedGuard } from '../offer/offer.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { SubscriptionGuard } from '../subscription/subscription.guard';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQuery } from './dto/list-products.query';
import { UpdateProductDto } from './dto/update-product.dto';
import { MAX_PRODUCT_PHOTO_BYTES, ProductService } from './product.service';

// Tartib muhim: avval JWT (kim ekanini aniqlaydi), keyin rol tekshiruvi
@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.FARMER)
export class ProductController {
  constructor(private readonly products: ProductService) {}

  @Post()
  @UseGuards(SubscriptionGuard, OfferAcceptedGuard)
  create(@CurrentUser() user: any, @Body() dto: CreateProductDto) {
    return this.products.create(this.farmerId(user), dto, user.id);
  }

  @Get()
  findMine(@CurrentUser() user: any, @Query() query: ListProductsQuery) {
    return this.products.findAllByFarmer(this.farmerId(user), query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.findOneByFarmer(this.farmerId(user), id);
  }

  /** Raqamli Yuk Yorlig'i (QR-Markirovka Pasporti) */
  @Get(':id/passport')
  passport(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.passport(this.farmerId(user), id);
  }

  @Put(':id')
  update(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(this.farmerId(user), id, dto);
  }

  /** Rasm yuklash (har chaqiruvda bitta fayl, jami 1-5 ta): multipart `file` */
  @Post(':id/photos')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_PRODUCT_PHOTO_BYTES, files: 1 } }))
  addPhoto(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @UploadedFile() file?: Express.Multer.File) {
    return this.products.addPhoto(this.farmerId(user), id, file);
  }

  @Delete(':id/photos/:index')
  removePhoto(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Param('index', ParseIntPipe) index: number) {
    return this.products.removePhoto(this.farmerId(user), id, index);
  }

  @Delete(':id')
  remove(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.remove(this.farmerId(user), id);
  }

  private farmerId(user: { farmer?: { id: string } | null }): string {
    if (!user.farmer) throw new ForbiddenException('Fermer profili topilmadi');
    return user.farmer.id;
  }
}
