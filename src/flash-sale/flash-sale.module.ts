import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlashSaleController } from './flash-sale.controller';
import { FlashSaleService } from './flash-sale.service';
import {
  FlashSaleProduct,
  FlashSaleProductSchema,
} from './schemas/flash-sale-product.schema';
import {
  FlashSaleOrder,
  FlashSaleOrderSchema,
} from './schemas/flash-sale-order.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FlashSaleProduct.name, schema: FlashSaleProductSchema },
      { name: FlashSaleOrder.name, schema: FlashSaleOrderSchema },
    ]),
  ],
  controllers: [FlashSaleController],
  providers: [FlashSaleService],
})
export class FlashSaleModule {}
