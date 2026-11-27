import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;

@Schema({ timestamps: true })
export class Conversation {
  @Prop({ type: Object, required: true })
  user: {
    _id: mongoose.Schema.Types.ObjectId;
    name: string;
    email: string;
    avatar?: string;
  };

  @Prop({ type: Object })
  lastMessage: {
    content: string;
    senderRole: 'USER' | 'ADMIN';
    createdAt: Date;
  };

  @Prop({ default: 0 })
  unreadByAdmin: number;

  @Prop({ default: 0 })
  unreadByUser: number;

  @Prop()
  createdAt: Date;

  @Prop()
  updatedAt: Date;

  @Prop()
  isDeleted: boolean;

  @Prop()
  deletedAt: Date;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);
ConversationSchema.index({ 'user._id': 1 });
ConversationSchema.index({ updatedAt: -1 });
