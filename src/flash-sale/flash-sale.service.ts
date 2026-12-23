import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Redis from 'ioredis';
import {
  FlashSaleProduct,
  FlashSaleProductDocument,
} from './schemas/flash-sale-product.schema';
import {
  FlashSaleOrder,
  FlashSaleOrderDocument,
} from './schemas/flash-sale-order.schema';
import {
  BuyFlashSaleDto,
  InitFlashSaleDto,
  SimulateRaceDto,
} from './dto/flash-sale.dto';

@Injectable()
export class FlashSaleService implements OnModuleInit, OnModuleDestroy {
  private redis: Redis;

  /**
   * Lua Script chạy đơn luồng (single-threaded) nguyên tử trên Redis:
   * - Kiểm tra tồn kho hiện tại trong Redis
   * - Nếu đủ hàng (>= quantity), lập tức DECRBY và trả về số lượng còn lại
   * - Nếu hết hàng (< quantity), trả về -1 (không trừ)
   */
  private readonly DEDUCT_STOCK_LUA = `
    local stock = tonumber(redis.call('GET', KEYS[1]))
    if not stock then
      return -2
    end
    local qty = tonumber(ARGV[1])
    if stock < qty then
      return -1
    end
    return redis.call('DECRBY', KEYS[1], qty)
  `;

  constructor(
    private readonly configService: ConfigService,
    @InjectModel(FlashSaleProduct.name)
    private readonly productModel: Model<FlashSaleProductDocument>,
    @InjectModel(FlashSaleOrder.name)
    private readonly orderModel: Model<FlashSaleOrderDocument>,
  ) {}

  onModuleInit() {
    this.redis = new Redis({
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
    });
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit();
    }
  }

  private getStockKey(productId: string) {
    return `flash_sale:stock:${productId}`;
  }

  /**
   * Khởi tạo hoặc Reset lại sản phẩm Flash Sale về stock = 1 (hoặc tùy chỉnh)
   * Đồng bộ tồn kho lên cả MongoDB và Redis, xóa lịch sử đơn hàng cũ để dễ test.
   */
  async initOrResetProduct(dto: InitFlashSaleDto) {
    const stock = dto.stock ?? 1;
    const name =
      dto.name ?? 'Gói VIP Tuyển Dụng Flash Sale (Chỉ còn 1 sản phẩm)';
    const price = dto.price ?? 990000;

    await this.productModel.deleteMany({});
    await this.orderModel.deleteMany({});

    const product = await this.productModel.create({
      name,
      price,
      stock,
    });

    const productId = product._id.toString();
    await this.redis.set(this.getStockKey(productId), stock);

    return {
      message: `Đã khởi tạo sản phẩm Flash Sale với tồn kho = ${stock} trên cả MongoDB và Redis`,
      product,
      redisStock: Number(await this.redis.get(this.getStockKey(productId))),
    };
  }

  private async resolveProduct(productId?: string) {
    const product = productId
      ? await this.productModel.findById(productId)
      : await this.productModel.findOne().sort({ createdAt: -1 });

    if (!product) {
      throw new NotFoundException(
        'Chưa có sản phẩm Flash Sale. Hãy gọi POST /api/v1/flash-sale/init trước!',
      );
    }
    return product;
  }

  /**
   * Xem trạng thái tồn kho hiện tại trong MongoDB, Redis và danh sách đơn đã mua thành công
   */
  async getStatus(productId?: string) {
    const product = await this.resolveProduct(productId);
    const id = product._id.toString();
    const redisStockRaw = await this.redis.get(this.getStockKey(id));
    const orders = await this.orderModel
      .find({ productId: product._id })
      .sort({ createdAt: 1 });

    return {
      product: {
        _id: product._id,
        name: product.name,
        price: product.price,
        mongoStock: product.stock,
        redisStock: redisStockRaw !== null ? Number(redisStockRaw) : null,
      },
      totalOrdersCreated: orders.length,
      orders,
    };
  }

  /**
   * Mua hàng dùng REDIS ATOMIC LUA SCRIPT:
   * - Redis chạy đơn luồng, thực thi Lua Script kiểm tra và trừ kho trong 1 thao tác nguyên tử.
   * - Chỉ người đầu tiên trừ kho thành công (trả về >= 0), người thứ 2 nhận ngay -1 (Hết hàng).
   */
  async buyWithRedisAtomic(dto: BuyFlashSaleDto) {
    const quantity = dto.quantity ?? 1;
    const product = await this.resolveProduct(dto.productId);
    const productId = product._id.toString();
    const stockKey = this.getStockKey(productId);

    // Nếu Redis chưa có key, nạp từ MongoDB lên (NX: chỉ set nếu chưa tồn tại)
    await this.redis.set(stockKey, product.stock, 'NX');

    // Thực thi Lua Script nguyên tử trên Redis
    const remainingStock = (await this.redis.eval(
      this.DEDUCT_STOCK_LUA,
      1,
      stockKey,
      quantity,
    )) as number;

    if (remainingStock === -1) {
      throw new BadRequestException(
        'Rất tiếc, sản phẩm vừa hết hàng! Người khác đã nhanh tay hơn.',
      );
    }

    try {
      // Đồng bộ trừ tồn kho dưới MongoDB và lưu Order
      await this.productModel.updateOne(
        { _id: product._id },
        { $inc: { stock: -quantity } },
      );

      const order = await this.orderModel.create({
        productId: product._id,
        buyerName: dto.buyerName,
        quantity,
      });

      return {
        status: 'SUCCESS',
        buyerName: dto.buyerName,
        remainingStock,
        orderId: order._id,
      };
    } catch (error) {
      // Nếu lưu DB lỗi thì hoàn lại tồn kho trên Redis (Compensation)
      await this.redis.incrby(stockKey, quantity);
      throw error;
    }
  }

  /**
   * Giả lập tự động:
   * 1. Reset sản phẩm về còn đúng 1 hàng (hoặc initialStock)
   * 2. Cho N người (mặc định 2 người) cùng bấm nút Mua ở cùng 1 thời điểm bằng Promise.allSettled
   * 3. Trả về kết quả ai mua được, ai bị chặn, và tồn kho cuối cùng.
   */
  async simulateConcurrentBuy(dto: SimulateRaceDto) {
    const initialStock = dto.initialStock ?? 1;
    const concurrentBuyers = dto.concurrentBuyers ?? 2;

    const { product } = await this.initOrResetProduct({
      stock: initialStock,
    });
    const productId = product._id.toString();

    const buyers = Array.from(
      { length: concurrentBuyers },
      (_, idx) => `Khách hàng #${idx + 1}`,
    );

    // Kích hoạt tất cả người mua bấm nút CÙNG MỘT LÚC
    const settledResults = await Promise.allSettled(
      buyers.map((buyerName) =>
        this.buyWithRedisAtomic({
          productId,
          buyerName,
          quantity: 1,
        }),
      ),
    );

    const timeline = settledResults.map((res, idx) => {
      if (res.status === 'fulfilled') {
        return {
          buyer: buyers[idx],
          outcome: 'MUA_THANH_CONG',
          detail: res.value,
        };
      }
      return {
        buyer: buyers[idx],
        outcome: 'THAT_BAI_HET_HANG',
        reason: res.reason?.message || 'Lỗi không xác định',
      };
    });

    const finalStatus = await this.getStatus(productId);
    const successCount = timeline.filter(
      (item) => item.outcome === 'MUA_THANH_CONG',
    ).length;

    return {
      scenario: {
        initialStock,
        concurrentBuyers,
      },
      summary: {
        successBuyersCount: successCount,
        failedBuyersCount: concurrentBuyers - successCount,
        verdict: `Có ${initialStock} hàng và chỉ đúng ${successCount} người mua được, ${concurrentBuyers - successCount} người còn lại bị chặn ngay lập tức!`,
      },
      finalInventory: finalStatus.product,
      resultsPerBuyer: timeline,
    };
  }
}
