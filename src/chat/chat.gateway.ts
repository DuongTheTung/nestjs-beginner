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
import { ChatService } from './chat.service';
import type { IUser } from '../users/users.interface';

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
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Tự động chạy khi Client mở kết nối Socket.IO
   */
  async handleConnection(client: Socket) {
    try {
      const rawToken =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization ||
        client.handshake.query?.token;

      if (!rawToken || typeof rawToken !== 'string') {
        client.disconnect();
        return;
      }

      const token = rawToken.startsWith('Bearer ')
        ? rawToken.slice(7)
        : rawToken;

      const payload = this.jwtService.verify<IUser>(token, {
        secret: this.configService.get<string>('JWT_ACCESS_TOKEN'),
      });

      // Lưu thông tin user đã xác thực vào socket session
      client.data.user = payload;

      // Mỗi user đều join vào room cá nhân của mình
      const userRoom = `user_${payload._id}`;
      await client.join(userRoom);

      // Nếu là ADMIN -> join thêm vào room chung của Admin để nhận mọi tin nhắn từ các User
      if (payload.role?.name === 'ADMIN') {
        await client.join('admin_room');
      }

      this.logger.log(
        `Socket connected: ${client.id} | User: ${payload.email} (${payload.role?.name})`,
      );
    } catch (error: any) {
      this.logger.warn(`Socket auth failed (${client.id}): ${error?.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user: IUser | undefined = client.data?.user;
    if (user) {
      this.logger.log(`Socket disconnected: ${client.id} | User: ${user.email}`);
    }
  }

  /**
   * Sự kiện gửi tin nhắn real-time giữa USER và ADMIN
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
    if (!sender || !payload?.content?.trim()) {
      return;
    }

    const result = await this.chatService.createMessage({
      sender,
      content: payload.content,
      conversationId: payload.conversationId,
      targetUserId: payload.targetUserId,
    });

    if (!result.conversation) return;

    const targetUserRoom = `user_${result.conversation.user._id.toString()}`;

    // Phát sự kiện new_message tới cả User sở hữu hộp thư và toàn bộ Admin đang online
    this.server
      .to([targetUserRoom, 'admin_room'])
      .emit('new_message', {
        message: result.message,
        conversation: result.conversation,
      });

    return result;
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
    if (!user || !payload?.conversationId) return;

    const readerRole = user.role?.name === 'ADMIN' ? 'ADMIN' : 'USER';
    const updatedConversation = await this.chatService.markAsRead(
      payload.conversationId,
      readerRole,
    );

    if (updatedConversation) {
      const targetUserRoom = `user_${updatedConversation.user._id.toString()}`;
      this.server
        .to([targetUserRoom, 'admin_room'])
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
      isTyping: boolean;
    },
  ) {
    const user: IUser | undefined = client.data?.user;
    if (!user) return;

    const isAdmin = user.role?.name === 'ADMIN';
    if (isAdmin && payload.targetUserId) {
      // Admin đang gõ -> báo cho User đó biết
      this.server.to(`user_${payload.targetUserId}`).emit('user_typing', {
        conversationId: payload.conversationId,
        senderName: user.name,
        senderRole: 'ADMIN',
        isTyping: payload.isTyping,
      });
    } else {
      // User đang gõ -> báo cho Admin biết
      this.server.to('admin_room').emit('user_typing', {
        conversationId: payload.conversationId,
        userId: user._id,
        senderName: user.name,
        senderRole: 'USER',
        isTyping: payload.isTyping,
      });
    }
  }
}
