import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';

export type FlashSaleOrderDocument = HydratedDocument<FlashSaleOrder>;

@Schema({ timestamps: true })
export class FlashSaleOrder {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FlashSaleProduct',
    required: true,
  })
  productId: mongoose.Schema.Types.ObjectId;

  @Prop({ required: true })
  buyerName: string;

  @Prop({ required: true })
  quantity: number;

  @Prop()
  createdAt: Date;
}

export const FlashSaleOrderSchema =
  SchemaFactory.createForClass(FlashSaleOrder);
