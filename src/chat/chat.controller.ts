import { Controller, ForbiddenException, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { ResponseMessage, SkipCheckPermission, User } from '../decorator/customize';
import type { IUser } from '../users/users.interface';

@ApiTags('chat')
@Controller('chat')
@SkipCheckPermission()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * 1. Dành cho USER: Lấy hộp thư của chính mình với Admin kèm lịch sử tin nhắn
   */
  @Get('my-conversation')
  @ResponseMessage('Lấy hộp thư hỗ trợ của người dùng')
  async getMyConversation(@User() user: IUser) {
    return await this.chatService.getOrCreateUserConversation(user);
  }

  /**
   * 2. Dành cho ADMIN: Lấy danh sách tất cả hộp thư của User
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
   * 3. Lấy lịch sử tin nhắn của 1 cuộc hội thoại cụ thể
   */
  @Get('conversations/:id/messages')
  @ResponseMessage('Lấy danh sách tin nhắn trong cuộc hội thoại')
  async getConversationMessages(@Param('id') id: string) {
    return await this.chatService.getConversationMessages(id);
  }

  /**
   * 4. Đánh dấu đã đọc qua REST (nếu cần)
   */
  @Patch('conversations/:id/read')
  @ResponseMessage('Đánh dấu đã đọc tin nhắn')
  async markRead(@Param('id') id: string, @User() user: IUser) {
    const readerRole = user.role?.name === 'ADMIN' ? 'ADMIN' : 'USER';
    return await this.chatService.markAsRead(id, readerRole);
  }
}
