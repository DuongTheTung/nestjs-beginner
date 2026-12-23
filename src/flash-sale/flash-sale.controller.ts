import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public, ResponseMessage } from '../decorator/customize';
import { FlashSaleService } from './flash-sale.service';
import {
  BuyFlashSaleDto,
  InitFlashSaleDto,
  SimulateRaceDto,
} from './dto/flash-sale.dto';

@ApiTags('flash-sale (Demo Giỏ Hàng & Redis Atomic)')
@Controller('flash-sale')
export class FlashSaleController {
  constructor(private readonly flashSaleService: FlashSaleService) {}

  @Public()
  @Post('init')
  @ApiOperation({
    summary: '1. Khởi tạo / Reset sản phẩm Flash Sale về còn đúng 1 hàng',
  })
  @ResponseMessage('Khởi tạo sản phẩm Flash Sale thành công')
  initProduct(@Body() dto: InitFlashSaleDto) {
    return this.flashSaleService.initOrResetProduct(dto);
  }

  @Public()
  @Get('status')
  @ApiOperation({
    summary: '2. Xem tồn kho hiện tại trên MongoDB + Redis và danh sách đơn đã mua',
  })
  @ResponseMessage('Lấy trạng thái giỏ hàng Flash Sale thành công')
  getStatus(@Query('productId') productId?: string) {
    return this.flashSaleService.getStatus(productId);
  }

  @Public()
  @Post('buy')
  @ApiOperation({
    summary: '3. Mua hàng dùng Redis Lua Script Atomic (Chống bán lố khi nhiều người cùng bấm mua)',
  })
  @ResponseMessage('Đặt mua thành công')
  buy(@Body() dto: BuyFlashSaleDto) {
    return this.flashSaleService.buyWithRedisAtomic(dto);
  }

  @Public()
  @Post('simulate')
  @ApiOperation({
    summary: '4. Test tự động: Còn 1 hàng nhưng 2 (hoặc N) người cùng bấm mua ở cùng 1 thời điểm',
  })
  @ResponseMessage('Chạy giả lập nhiều người cùng bấm mua')
  simulate(@Body() dto: SimulateRaceDto) {
    return this.flashSaleService.simulateConcurrentBuy(dto);
  }
}
