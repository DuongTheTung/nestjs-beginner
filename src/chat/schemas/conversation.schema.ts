import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;

export type ChatSenderRole = 'USER' | 'GUEST' | 'ADMIN' | 'BOT';
export type ChatMode = 'BOT' | 'ADMIN';

@Schema({ timestamps: true })
export class Conversation {
  @Prop({ default: false })
  isGuest: boolean;

  @Prop({ type: String, required: false })
  guestId?: string;

  @Prop({ type: String, enum: ['BOT', 'ADMIN'], default: 'BOT' })
  mode: ChatMode;

  @Prop({ type: Object, required: true })
  user: {
    _id?: mongoose.Schema.Types.ObjectId | string | null;
    name: string;
    email?: string;
    avatar?: string;
  };

  @Prop({ type: Object })
  lastMessage: {
    content: string;
    senderRole: ChatSenderRole;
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
ConversationSchema.index({ guestId: 1 }, { sparse: true });
ConversationSchema.index({ updatedAt: -1 });
