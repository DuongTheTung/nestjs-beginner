import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import {
  Public,
  ResponseMessage,
  SkipCheckPermission,
  User,
} from '../decorator/customize';
import type { IUser } from '../users/users.interface';
import type { ChatMode } from './schemas/conversation.schema';

@ApiTags('chat')
@Controller('chat')
@SkipCheckPermission()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * 1. Dành cho USER đã đăng nhập: Lấy hộp thư của chính mình kèm lịch sử tin nhắn
   */
  @Get('my-conversation')
  @ResponseMessage('Lấy hộp thư hỗ trợ của người dùng')
  async getMyConversation(@User() user: IUser) {
    return await this.chatService.getOrCreateUserConversation(user);
  }

  /**
   * 2. Dành cho GUEST (không cần đăng nhập): Lấy hoặc tạo hộp thư theo guestId
   */
  @Public()
  @Get('guest-conversation')
  @ResponseMessage('Lấy hộp thư hỗ trợ cho khách vãng lai')
  async getGuestConversation(
    @Query('guestId') guestId: string,
    @Query('name') name?: string,
  ) {
    return await this.chatService.getOrCreateGuestConversation(guestId, name);
  }

  /**
   * 3. Dành cho GUEST: Chuyển chế độ BOT <-> ADMIN
   */
  @Public()
  @Patch('guest-conversation/:id/mode')
  @ResponseMessage('Chuyển đổi chế độ chat cho khách vãng lai')
  async switchGuestMode(
    @Param('id') id: string,
    @Body() body: { guestId: string; mode: ChatMode },
  ) {
    return await this.chatService.switchMode({
      conversationId: id,
      mode: body.mode,
      guestId: body.guestId,
    });
  }

  /**
   * 4. Dành cho ADMIN: Lấy danh sách tất cả hộp thư của User & Guest
   */
  @Get('conversations')
  @ResponseMessage('Lấy danh sách hộp thư hỗ trợ cho Admin')
  async getAllConversations(@User() user: IUser) {
    if (user.role?.name !== 'ADMIN') {
      throw new ForbiddenException('Chỉ Admin mới có quyền xem toàn bộ hộp thư');
    }
    return await this.chatService.getAllConversationsForAdmin();
  }

  /**
   * 5. Lấy lịch sử tin nhắn của 1 cuộc hội thoại cụ thể
   */
  @Get('conversations/:id/messages')
  @ResponseMessage('Lấy danh sách tin nhắn trong cuộc hội thoại')
  async getConversationMessages(@Param('id') id: string, @User() user: IUser) {
    return await this.chatService.getConversationMessages(id, user);
  }

  /**
   * 6. Chuyển đổi chế độ BOT <-> ADMIN (dành cho User đã login và Admin)
   */
  @Patch('conversations/:id/mode')
  @ResponseMessage('Chuyển đổi chế độ chat')
  async switchMode(
    @Param('id') id: string,
    @Body() body: { mode: ChatMode },
    @User() user: IUser,
  ) {
    return await this.chatService.switchMode({
      conversationId: id,
      mode: body.mode,
      user,
    });
  }

  /**
   * 7. Đánh dấu đã đọc qua REST (nếu cần)
   */
  @Patch('conversations/:id/read')
  @ResponseMessage('Đánh dấu đã đọc tin nhắn')
  async markRead(@Param('id') id: string, @User() user: IUser) {
    const readerRole = user.role?.name === 'ADMIN' ? 'ADMIN' : 'USER';
    return await this.chatService.markAsRead(id, readerRole);
  }
}
