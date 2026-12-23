import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';
import { Conversation, type ChatSenderRole } from './conversation.schema';

export type MessageDocument = HydratedDocument<Message>;

@Schema({ timestamps: true })
export class Message {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: Conversation.name,
    required: true,
  })
  conversationId: mongoose.Schema.Types.ObjectId;

  @Prop({ type: Object, required: true })
  sender: {
    _id?: mongoose.Schema.Types.ObjectId | string | null;
    name: string;
    email?: string;
    role: string;
  };

  @Prop({ required: true, enum: ['USER', 'GUEST', 'ADMIN', 'BOT'] })
  senderRole: ChatSenderRole;

  @Prop({ required: true })
  content: string;

  @Prop({ type: [String], default: [] })
  quickReplies?: string[];

  @Prop({ default: false })
  isRead: boolean;

  @Prop()
  createdAt: Date;

  @Prop()
  updatedAt: Date;

  @Prop()
  isDeleted: boolean;

  @Prop()
  deletedAt: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ conversationId: 1, createdAt: 1 });
