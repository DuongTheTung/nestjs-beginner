import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FlashSaleProductDocument = HydratedDocument<FlashSaleProduct>;

@Schema({ timestamps: true })
export class FlashSaleProduct {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  price: number;

  @Prop({ required: true })
  stock: number;

  @Prop()
  createdAt: Date;

  @Prop()
  updatedAt: Date;
}

export const FlashSaleProductSchema =
  SchemaFactory.createForClass(FlashSaleProduct);
