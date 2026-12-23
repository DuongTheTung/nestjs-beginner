import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class InitFlashSaleDto {
  @ApiPropertyOptional({ example: 'Gói VIP Tuyển Dụng Flash Sale (Giới hạn 1 suất)' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 990000 })
  @IsOptional()
  @IsInt()
  price?: number;

  @ApiPropertyOptional({ example: 1, description: 'Số lượng tồn kho ban đầu (mặc định: 1)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  stock?: number;
}

export class BuyFlashSaleDto {
  @ApiPropertyOptional({ description: 'ID sản phẩm (nếu bỏ trống sẽ tự lấy sản phẩm Flash Sale mới nhất)' })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiProperty({ example: 'Nguyen Van A', description: 'Tên người mua' })
  @IsNotEmpty()
  @IsString()
  buyerName: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

export class SimulateRaceDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Số lượng hàng tồn kho trước khi bắn request đồng thời (mặc định: 1)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  initialStock?: number;

  @ApiPropertyOptional({
    example: 2,
    description: 'Số người cùng bấm nút Mua ở cùng một thời điểm (mặc định: 2)',
  })
  @IsOptional()
  @IsInt()
  @Min(2)
  concurrentBuyers?: number;
}
