import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatService, type IGuestIdentity } from './chat.service';
import { ChatbotService } from './chatbot.service';
import type { IUser } from '../users/users.interface';
import type { ChatMode, ConversationDocument } from './schemas/conversation.schema';

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly chatbotService: ChatbotService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private getClientRoom(conversation: ConversationDocument): string {
    if (conversation.isGuest && conversation.guestId) {
      return `guest_${conversation.guestId}`;
    }
    return `user_${conversation.user?._id?.toString()}`;
  }

  /**
   * Tự động chạy khi Client mở kết nối Socket.IO
   * Hỗ trợ cả User/Admin (JWT token) lẫn Khách chưa đăng nhập (guestId)
   */
  async handleConnection(client: Socket) {
    try {
      const rawToken =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization ||
        client.handshake.query?.token;

      if (rawToken && typeof rawToken === 'string') {
        const token = rawToken.startsWith('Bearer ')
          ? rawToken.slice(7)
          : rawToken;

        const payload = this.jwtService.verify<IUser>(token, {
          secret: this.configService.get<string>('JWT_ACCESS_TOKEN'),
        });

        client.data.user = payload;

        const userRoom = `user_${payload._id}`;
        await client.join(userRoom);

        if (payload.role?.name === 'ADMIN') {
          await client.join('admin_room');
        }

        this.logger.log(
          `Socket connected: ${client.id} | User: ${payload.email} (${payload.role?.name})`,
        );
        return;
      }

      // Nếu không có token -> kiểm tra guestId cho khách vãng lai
      const rawGuestId =
        client.handshake.auth?.guestId || client.handshake.query?.guestId;

      if (
        rawGuestId &&
        typeof rawGuestId === 'string' &&
        rawGuestId.trim().length >= 6 &&
        rawGuestId.trim().length <= 100
      ) {
        const guestId = rawGuestId.trim();
        const guestName =
          typeof client.handshake.auth?.guestName === 'string'
            ? client.handshake.auth.guestName
            : undefined;

        const guest: IGuestIdentity = { guestId, name: guestName };
        client.data.guest = guest;

        await client.join(`guest_${guestId}`);

        this.logger.log(
          `Socket connected: ${client.id} | Guest: ${guestId}`,
        );
        return;
      }

      this.logger.warn(`Socket rejected (${client.id}): missing token and guestId`);
      client.disconnect();
    } catch (error: any) {
      this.logger.warn(`Socket auth failed (${client.id}): ${error?.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user: IUser | undefined = client.data?.user;
    const guest: IGuestIdentity | undefined = client.data?.guest;
    if (user) {
      this.logger.log(`Socket disconnected: ${client.id} | User: ${user.email}`);
    } else if (guest) {
      this.logger.log(`Socket disconnected: ${client.id} | Guest: ${guest.guestId}`);
    }
  }

  /**
   * Sự kiện gửi tin nhắn real-time (USER / GUEST / ADMIN) + tự động gọi Chatbot nếu mode === 'BOT'
   */
  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      content: string;
      conversationId?: string;
      targetUserId?: string;
    },
  ) {
    const sender: IUser | undefined = client.data?.user;
    const guest: IGuestIdentity | undefined = client.data?.guest;

    if ((!sender && !guest) || !payload?.content?.trim()) {
      return;
    }

    const result = await this.chatService.createMessage({
      sender,
      guest,
      content: payload.content,
      conversationId: payload.conversationId,
      targetUserId: payload.targetUserId,
    });

    if (!result.conversation) return;

    const targetRoom = this.getClientRoom(result.conversation);

    // Phát sự kiện new_message tới cả chủ hộp thư (User/Guest) và admin_room
    this.server.to([targetRoom, 'admin_room']).emit('new_message', {
      message: result.message,
      conversation: result.conversation,
    });

    // Nếu Admin vừa tự động tiếp quản từ Bot -> thông báo đổi mode
    if (result.modeAutoSwitched) {
      this.server
        .to([targetRoom, 'admin_room'])
        .emit('conversation_mode_changed', {
          conversationId: result.conversation._id.toString(),
          mode: result.conversation.mode,
          conversation: result.conversation,
        });
    }

    const isAdminSender = sender?.role?.name === 'ADMIN';
    const currentMode: ChatMode = result.conversation.mode || 'BOT';

    // Nếu người gửi là USER/GUEST và hộp thư đang ở chế độ BOT -> kích hoạt Chatbot trả lời tự động
    if (!isAdminSender && currentMode === 'BOT') {
      const convId = result.conversation._id.toString();
      this.triggerBotReply(convId, targetRoom, payload.content);
    }

    return result;
  }

  private async triggerBotReply(
    conversationId: string,
    targetRoom: string,
    userContent: string,
  ) {
    try {
      // Báo trạng thái "Trợ lý AI đang trả lời..."
      this.server.to(targetRoom).emit('user_typing', {
        conversationId,
        senderName: 'Trợ lý AI',
        senderRole: 'BOT',
        isTyping: true,
      });

      const recentMessages = await this.chatService.getRecentMessages(
        conversationId,
        8,
      );

      const botResult = await this.chatbotService.generateReply(
        userContent,
        recentMessages,
      );

      const botSaved = await this.chatService.createBotMessage({
        conversationId,
        content: botResult.reply,
        quickReplies: botResult.quickReplies,
        switchToAdmin: botResult.shouldHandoverToAdmin,
      });

      if (botSaved.conversation) {
        this.server.to([targetRoom, 'admin_room']).emit('new_message', {
          message: botSaved.message,
          conversation: botSaved.conversation,
        });

        if (botResult.shouldHandoverToAdmin) {
          this.server
            .to([targetRoom, 'admin_room'])
            .emit('conversation_mode_changed', {
              conversationId,
              mode: 'ADMIN',
              conversation: botSaved.conversation,
            });
        }
      }
    } catch (error: any) {
      this.logger.error(`Chatbot reply error: ${error?.message}`);
    } finally {
      this.server.to(targetRoom).emit('user_typing', {
        conversationId,
        senderName: 'Trợ lý AI',
        senderRole: 'BOT',
        isTyping: false,
      });
    }
  }

  /**
   * Sự kiện chuyển đổi chế độ BOT <-> ADMIN real-time
   */
  @SubscribeMessage('switch_mode')
  async handleSwitchMode(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string; mode: ChatMode },
  ) {
    const user: IUser | undefined = client.data?.user;
    const guest: IGuestIdentity | undefined = client.data?.guest;

    if ((!user && !guest) || !payload?.conversationId || !payload?.mode) {
      return;
    }

    const updatedConversation = await this.chatService.switchMode({
      conversationId: payload.conversationId,
      mode: payload.mode,
      user,
      guestId: guest?.guestId,
    });

    if (updatedConversation) {
      const targetRoom = this.getClientRoom(updatedConversation);
      this.server
        .to([targetRoom, 'admin_room'])
        .emit('conversation_mode_changed', {
          conversationId: payload.conversationId,
          mode: updatedConversation.mode,
          conversation: updatedConversation,
        });
    }

    return updatedConversation;
  }

  /**
   * Sự kiện đánh dấu đã đọc tin nhắn
   */
  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string },
  ) {
    const user: IUser | undefined = client.data?.user;
    const guest: IGuestIdentity | undefined = client.data?.guest;
    if ((!user && !guest) || !payload?.conversationId) return;

    const readerRole: 'USER' | 'GUEST' | 'ADMIN' = user
      ? user.role?.name === 'ADMIN'
        ? 'ADMIN'
        : 'USER'
      : 'GUEST';

    const updatedConversation = await this.chatService.markAsRead(
      payload.conversationId,
      readerRole,
    );

    if (updatedConversation) {
      const targetRoom = this.getClientRoom(updatedConversation);
      this.server
        .to([targetRoom, 'admin_room'])
        .emit('conversation_read', {
          conversationId: payload.conversationId,
          readerRole,
          conversation: updatedConversation,
        });
    }

    return updatedConversation;
  }

  /**
   * Sự kiện báo hiệu "Đang nhập..." (Typing indicator)
   */
  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      conversationId: string;
      targetUserId?: string;
      targetGuestId?: string;
      isTyping: boolean;
    },
  ) {
    const user: IUser | undefined = client.data?.user;
    const guest: IGuestIdentity | undefined = client.data?.guest;
    if (!user && !guest) return;

    const isAdmin = user?.role?.name === 'ADMIN';
    if (isAdmin) {
      const targetRoom = payload.targetGuestId
        ? `guest_${payload.targetGuestId}`
        : payload.targetUserId
          ? `user_${payload.targetUserId}`
          : null;

      if (targetRoom) {
        this.server.to(targetRoom).emit('user_typing', {
          conversationId: payload.conversationId,
          senderName: user!.name,
          senderRole: 'ADMIN',
          isTyping: payload.isTyping,
        });
      }
    } else if (user) {
      this.server.to('admin_room').emit('user_typing', {
        conversationId: payload.conversationId,
        userId: user._id,
        senderName: user.name,
        senderRole: 'USER',
        isTyping: payload.isTyping,
      });
    } else if (guest) {
      this.server.to('admin_room').emit('user_typing', {
        conversationId: payload.conversationId,
        guestId: guest.guestId,
        senderName: guest.name || 'Khách',
        senderRole: 'GUEST',
        isTyping: payload.isTyping,
      });
    }
  }
}
