import { Module } from '@nestjs/common';
import { ProductController } from './product.controller';
import { OperatorProductController } from './operator-product.controller';
import { ProductService } from './product.service';

@Module({
  controllers: [ProductController, OperatorProductController],
  providers: [ProductService],
})
export class ProductModule {}
