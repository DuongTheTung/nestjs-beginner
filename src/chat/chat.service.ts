import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import type { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import {
  ChatMode,
  ChatSenderRole,
  Conversation,
  ConversationDocument,
} from './schemas/conversation.schema';
import { Message, MessageDocument } from './schemas/message.schema';
import { ChatbotService } from './chatbot.service';
import type { IUser } from '../users/users.interface';

export interface IGuestIdentity {
  guestId: string;
  name?: string;
  email?: string;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: SoftDeleteModel<ConversationDocument>,
    @InjectModel(Message.name)
    private messageModel: SoftDeleteModel<MessageDocument>,
    private chatbotService: ChatbotService,
  ) {}

  private formatGuestName(guestId: string, providedName?: string): string {
    if (providedName?.trim()) return providedName.trim();
    const suffix = guestId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
    return `Khách #${suffix || '0000'}`;
  }

  private async createWelcomeBotMessage(conversation: ConversationDocument) {
    const welcome = this.chatbotService.getWelcomeMessage();
    const botMsg = await this.messageModel.create({
      conversationId: conversation._id,
      sender: {
        _id: 'BOT',
        name: 'Trợ lý AI',
        email: '',
        role: 'BOT',
      },
      senderRole: 'BOT',
      content: welcome.content,
      quickReplies: welcome.quickReplies,
      isRead: true,
    });

    await this.conversationModel.findByIdAndUpdate(conversation._id, {
      lastMessage: {
        content: welcome.content,
        senderRole: 'BOT',
        createdAt: botMsg.createdAt || new Date(),
      },
    });

    return botMsg;
  }

  /**
   * Dành cho USER đã đăng nhập: Lấy hoặc tự tạo hộp thư kèm lịch sử tin nhắn
   */
  async getOrCreateUserConversation(user: IUser) {
    const userObjectId = new mongoose.Types.ObjectId(user._id);
    let conversation = await this.conversationModel.findOne({
      isGuest: { $ne: true },
      'user._id': { $in: [user._id, userObjectId] },
    });

    if (!conversation) {
      conversation = await this.conversationModel.create({
        isGuest: false,
        mode: 'BOT',
        user: {
          _id: userObjectId,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
        },
        unreadByAdmin: 0,
        unreadByUser: 0,
      });

      await this.createWelcomeBotMessage(conversation);
      conversation = await this.conversationModel.findById(conversation._id);
    }

    const messages = await this.messageModel
      .find({ conversationId: conversation!._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .exec();

    return {
      conversation,
      messages,
    };
  }

  /**
   * Dành cho GUEST (chưa đăng nhập): Lấy hoặc tự tạo hộp thư theo guestId
   */
  async getOrCreateGuestConversation(guestId: string, guestName?: string) {
    const cleanGuestId = guestId?.trim();
    if (!cleanGuestId || cleanGuestId.length < 6 || cleanGuestId.length > 100) {
      throw new BadRequestException('guestId không hợp lệ');
    }

    let conversation = await this.conversationModel.findOne({
      isGuest: true,
      guestId: cleanGuestId,
    });

    if (!conversation) {
      conversation = await this.conversationModel.create({
        isGuest: true,
        guestId: cleanGuestId,
        mode: 'BOT',
        user: {
          _id: null,
          name: this.formatGuestName(cleanGuestId, guestName),
          email: '',
        },
        unreadByAdmin: 0,
        unreadByUser: 0,
      });

      await this.createWelcomeBotMessage(conversation);
      conversation = await this.conversationModel.findById(conversation._id);
    }

    const messages = await this.messageModel
      .find({ conversationId: conversation!._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .exec();

    return {
      conversation,
      messages,
    };
  }

  /**
   * Dành cho ADMIN: Lấy danh sách toàn bộ hộp thư (User + Guest), mới nhất lên đầu
   */
  async getAllConversationsForAdmin() {
    return await this.conversationModel
      .find({})
      .sort({ updatedAt: -1 })
      .exec();
  }

  /**
   * Lấy danh sách tin nhắn theo conversationId (có kiểm tra quyền sở hữu)
   */
  async getConversationMessages(conversationId: string, requester?: IUser) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestException('conversationId không hợp lệ');
    }

    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại');
    }

    if (requester && requester.role?.name !== 'ADMIN') {
      const ownerId = conversation.user?._id?.toString();
      if (!ownerId || ownerId !== requester._id?.toString()) {
        throw new ForbiddenException('Bạn không có quyền xem cuộc hội thoại này');
      }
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
   * Lấy N tin nhắn gần nhất để làm lịch sử ngữ cảnh cho Chatbot AI
   */
  async getRecentMessages(conversationId: string, limit = 8) {
    const msgs = await this.messageModel
      .find({ conversationId: new mongoose.Types.ObjectId(conversationId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
    return msgs.reverse();
  }

  /**
   * Lưu tin nhắn mới từ USER, GUEST hoặc ADMIN
   */
  async createMessage(params: {
    sender?: IUser;
    guest?: IGuestIdentity;
    content: string;
    conversationId?: string;
    targetUserId?: string;
  }) {
    const { sender, guest, content, conversationId, targetUserId } = params;
    const trimmedContent = content?.trim();
    if (!trimmedContent) {
      throw new BadRequestException('Nội dung tin nhắn không được rỗng');
    }

    const isGuest = !sender && !!guest;
    const isAdmin = !!sender && sender.role?.name === 'ADMIN';
    const senderRole: ChatSenderRole = isAdmin
      ? 'ADMIN'
      : isGuest
        ? 'GUEST'
        : 'USER';

    let conversation: ConversationDocument | null = null;

    if (isGuest && guest) {
      conversation = await this.conversationModel.findOne({
        isGuest: true,
        guestId: guest.guestId,
      });

      if (!conversation) {
        conversation = await this.conversationModel.create({
          isGuest: true,
          guestId: guest.guestId,
          mode: 'BOT',
          user: {
            _id: null,
            name: this.formatGuestName(guest.guestId, guest.name),
            email: guest.email || '',
          },
          unreadByAdmin: 0,
          unreadByUser: 0,
        });
      }
    } else if (sender && !isAdmin) {
      const userObjectId = new mongoose.Types.ObjectId(sender._id);
      conversation = await this.conversationModel.findOne({
        isGuest: { $ne: true },
        'user._id': { $in: [sender._id, userObjectId] },
      });

      if (!conversation) {
        conversation = await this.conversationModel.create({
          isGuest: false,
          mode: 'BOT',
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
    } else if (isAdmin) {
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
    } else {
      throw new BadRequestException('Thiếu thông tin người gửi');
    }

    // 1. Tạo bản ghi Message mới
    const newMessage = await this.messageModel.create({
      conversationId: conversation._id,
      sender: isGuest && guest
        ? {
            _id: guest.guestId,
            name: conversation.user?.name || this.formatGuestName(guest.guestId, guest.name),
            email: guest.email || '',
            role: 'GUEST',
          }
        : {
            _id: new mongoose.Types.ObjectId(sender!._id),
            name: sender!.name,
            email: sender!.email,
            role: senderRole,
          },
      senderRole,
      content: trimmedContent,
      isRead: false,
    });

    // 2. Cập nhật lastMessage, mode và bộ đếm tin chưa đọc trong Conversation
    const currentMode: ChatMode = conversation.mode || 'BOT';
    const updateQuery: any = {
      lastMessage: {
        content: trimmedContent,
        senderRole,
        createdAt: newMessage.createdAt || new Date(),
      },
    };

    let modeAutoSwitched = false;

    if (senderRole === 'ADMIN') {
      updateQuery.$inc = { unreadByUser: 1 };
      // Khi Admin chủ động nhắn tin -> tự động tiếp quản (tắt Bot)
      if (currentMode !== 'ADMIN') {
        updateQuery.mode = 'ADMIN';
        modeAutoSwitched = true;
      }
    } else {
      // Chỉ tăng unreadByAdmin khi cuộc hội thoại đang ở chế độ ADMIN
      if (currentMode === 'ADMIN') {
        updateQuery.$inc = { unreadByAdmin: 1 };
      }
    }

    const updatedConversation = await this.conversationModel.findByIdAndUpdate(
      conversation._id,
      updateQuery,
      { new: true },
    );

    return {
      message: newMessage,
      conversation: updatedConversation,
      modeAutoSwitched,
    };
  }

  /**
   * Lưu tin nhắn trả lời tự động từ BOT
   */
  async createBotMessage(params: {
    conversationId: string;
    content: string;
    quickReplies?: string[];
    switchToAdmin?: boolean;
  }) {
    const { conversationId, content, quickReplies, switchToAdmin } = params;
    const convObjectId = new mongoose.Types.ObjectId(conversationId);

    const botMessage = await this.messageModel.create({
      conversationId: convObjectId,
      sender: {
        _id: 'BOT',
        name: 'Trợ lý AI',
        email: '',
        role: 'BOT',
      },
      senderRole: 'BOT',
      content,
      quickReplies: quickReplies || [],
      isRead: true,
    });

    const updateQuery: any = {
      lastMessage: {
        content,
        senderRole: 'BOT',
        createdAt: botMessage.createdAt || new Date(),
      },
    };

    if (switchToAdmin) {
      updateQuery.mode = 'ADMIN';
      updateQuery.$inc = { unreadByAdmin: 1 };
    }

    const updatedConversation = await this.conversationModel.findByIdAndUpdate(
      convObjectId,
      updateQuery,
      { new: true },
    );

    return {
      message: botMessage,
      conversation: updatedConversation,
    };
  }

  /**
   * Chuyển đổi chế độ cuộc hội thoại giữa BOT và ADMIN
   */
  async switchMode(params: {
    conversationId: string;
    mode: ChatMode;
    user?: IUser;
    guestId?: string;
  }) {
    const { conversationId, mode, user, guestId } = params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestException('conversationId không hợp lệ');
    }
    if (mode !== 'BOT' && mode !== 'ADMIN') {
      throw new BadRequestException('mode phải là BOT hoặc ADMIN');
    }

    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại');
    }

    // Kiểm tra quyền thay đổi mode
    if (user) {
      const isAdmin = user.role?.name === 'ADMIN';
      const ownerId = conversation.user?._id?.toString();
      if (!isAdmin && ownerId !== user._id?.toString()) {
        throw new ForbiddenException('Bạn không có quyền thao tác cuộc hội thoại này');
      }
    } else if (guestId) {
      if (!conversation.isGuest || conversation.guestId !== guestId) {
        throw new ForbiddenException('guestId không khớp với cuộc hội thoại');
      }
    } else {
      throw new ForbiddenException('Không có quyền thay đổi chế độ chat');
    }

    const updateQuery: any = { $set: { mode } };
    if (mode === 'ADMIN') {
      updateQuery.$inc = { unreadByAdmin: 1 };
    }

    return await this.conversationModel.findByIdAndUpdate(
      conversationId,
      updateQuery,
      { new: true },
    );
  }

  /**
   * Đánh dấu đã đọc tin nhắn trong cuộc hội thoại
   */
  async markAsRead(
    conversationId: string,
    readerRole: 'USER' | 'GUEST' | 'ADMIN',
  ) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new BadRequestException('conversationId không hợp lệ');
    }

    const isAdminReader = readerRole === 'ADMIN';
    const updateField = isAdminReader
      ? { unreadByAdmin: 0 }
      : { unreadByUser: 0 };

    const targetSenderRoles: ChatSenderRole[] = isAdminReader
      ? ['USER', 'GUEST']
      : ['ADMIN', 'BOT'];

    await this.messageModel.updateMany(
      {
        conversationId: new mongoose.Types.ObjectId(conversationId),
        senderRole: { $in: targetSenderRoles },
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
