import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import type { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { Conversation, ConversationDocument } from './schemas/conversation.schema';
import { Message, MessageDocument } from './schemas/message.schema';
import type { IUser } from '../users/users.interface';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: SoftDeleteModel<ConversationDocument>,
    @InjectModel(Message.name)
    private messageModel: SoftDeleteModel<MessageDocument>,
  ) {}

  /**
   * Dành cho USER: Lấy hoặc tự tạo hộp thư của User đó với Admin, kèm lịch sử tin nhắn
   */
  async getOrCreateUserConversation(user: IUser) {
    const userObjectId = new mongoose.Types.ObjectId(user._id);
    let conversation = await this.conversationModel.findOne({
      'user._id': { $in: [user._id, userObjectId] },
    });

    if (!conversation) {
      conversation = await this.conversationModel.create({
        user: {
          _id: userObjectId,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
        },
        unreadByAdmin: 0,
        unreadByUser: 0,
      });
    }

    const messages = await this.messageModel
      .find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .exec();

    return {
      conversation,
      messages,
    };
  }

  /**
   * Dành cho ADMIN: Lấy danh sách toàn bộ các hộp thư của User, mới nhất lên đầu
   */
  async getAllConversationsForAdmin() {
    return await this.conversationModel
      .find({})
      .sort({ updatedAt: -1 })
      .exec();
  }

  /**
   * Lấy danh sách tin nhắn theo conversationId
   */
  async getConversationMessages(conversationId: string) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestException('conversationId không hợp lệ');
    }

    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại');
    }

    const messages = await this.messageModel
      .find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(200)
      .exec();

    return {
      conversation,
      messages,
    };
  }

  /**
   * Lưu tin nhắn mới và cập nhật trạng thái hộp thư (Conversation)
   */
  async createMessage(params: {
    sender: IUser;
    content: string;
    conversationId?: string;
    targetUserId?: string;
  }) {
    const { sender, content, conversationId, targetUserId } = params;
    const trimmedContent = content?.trim();
    if (!trimmedContent) {
      throw new BadRequestException('Nội dung tin nhắn không được rỗng');
    }

    const isAdmin = sender.role?.name === 'ADMIN';
    const senderRole: 'USER' | 'ADMIN' = isAdmin ? 'ADMIN' : 'USER';

    let conversation: ConversationDocument | null = null;

    if (!isAdmin) {
      // Nếu người gửi là USER -> Tìm hoặc tạo hộp thư của chính User đó
      const userObjectId = new mongoose.Types.ObjectId(sender._id);
      conversation = await this.conversationModel.findOne({
        'user._id': { $in: [sender._id, userObjectId] },
      });

      if (!conversation) {
        conversation = await this.conversationModel.create({
          user: {
            _id: userObjectId,
            name: sender.name,
            email: sender.email,
            avatar: sender.avatar,
          },
          unreadByAdmin: 0,
          unreadByUser: 0,
        });
      }
    } else {
      // Nếu người gửi là ADMIN -> Tìm hộp thư theo conversationId hoặc targetUserId
      if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
        conversation = await this.conversationModel.findById(conversationId);
      } else if (targetUserId && mongoose.Types.ObjectId.isValid(targetUserId)) {
        const targetObjId = new mongoose.Types.ObjectId(targetUserId);
        conversation = await this.conversationModel.findOne({
          'user._id': { $in: [targetUserId, targetObjId] },
        });
      }

      if (!conversation) {
        throw new NotFoundException('Không tìm thấy hộp thư của người dùng này');
      }
    }

    // 1. Tạo bản ghi Message mới
    const newMessage = await this.messageModel.create({
      conversationId: conversation._id,
      sender: {
        _id: new mongoose.Types.ObjectId(sender._id),
        name: sender.name,
        email: sender.email,
        role: senderRole,
      },
      senderRole,
      content: trimmedContent,
      isRead: false,
    });

    // 2. Cập nhật lastMessage và bộ đếm tin chưa đọc trong Conversation
    const updateQuery: any = {
      lastMessage: {
        content: trimmedContent,
        senderRole,
        createdAt: newMessage.createdAt || new Date(),
      },
    };

    if (senderRole === 'USER') {
      updateQuery.$inc = { unreadByAdmin: 1 };
    } else {
      updateQuery.$inc = { unreadByUser: 1 };
    }

    const updatedConversation = await this.conversationModel.findByIdAndUpdate(
      conversation._id,
      updateQuery,
      { new: true },
    );

    return {
      message: newMessage,
      conversation: updatedConversation,
    };
  }

  /**
   * Đánh dấu đã đọc tin nhắn trong cuộc hội thoại
   */
  async markAsRead(conversationId: string, readerRole: 'USER' | 'ADMIN') {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestException('conversationId không hợp lệ');
    }

    const updateField =
      readerRole === 'ADMIN' ? { unreadByAdmin: 0 } : { unreadByUser: 0 };

    const oppositeSenderRole = readerRole === 'ADMIN' ? 'USER' : 'ADMIN';

    await this.messageModel.updateMany(
      {
        conversationId: new mongoose.Types.ObjectId(conversationId),
        senderRole: oppositeSenderRole,
        isRead: false,
      },
      { $set: { isRead: true } },
    );

    return await this.conversationModel.findByIdAndUpdate(
      conversationId,
      { $set: updateField },
      { new: true },
    );
  }
}
