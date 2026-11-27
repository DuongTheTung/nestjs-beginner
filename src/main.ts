import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { TransformInterceptor } from './core/transform.interceptor';
import cookieParser from 'cookie-parser';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);
  // đọc metadate từ custom decorate (@Public,@Roles)
  const reflector = app.get(Reflector);
  // áp dụng jwtguard global
  app.useGlobalGuards(new JwtAuthGuard(reflector));
  // áp dụng validate tự động DTO
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  // áp dụng transform interceptor chuẩn hóa dữ liệu trả về
  app.useGlobalInterceptors(new TransformInterceptor(reflector));

  app.useStaticAssets(join(__dirname, '..', 'public'));

  // Fallback sang MinIO cho các file /images/:folder/:fileName không nằm trên ổ đĩa local
  const minioEndpoint = configService.get<string>('MINIO_ENDPOINT', 'localhost');
  const minioPort = configService.get<string>('MINIO_PORT', '9000');
  const minioUseSSL = configService.get<string>('MINIO_USE_SSL', 'false') === 'true';
  const minioBucket = configService.get<string>('MINIO_BUCKET', 'images');
  const minioProtocol = minioUseSSL ? 'https' : 'http';
  app.use('/images/:folder/:fileName', (req: any, res: any) => {
    const { folder, fileName } = req.params;
    return res.redirect(
      `${minioProtocol}://${minioEndpoint}:${minioPort}/${minioBucket}/${encodeURIComponent(folder)}/${encodeURIComponent(fileName)}`,
    );
  });

  app.use(cookieParser('my-secret'));
  //cấu hình cors
  app.enableCors({
    "origin": true,
    "methods": "GET,HEAD,PUT,PATCH,POST,DELETE",
    "preflightContinue": false,
    "optionsSuccessStatus": 204,
    credentials: true,
  });

  //config versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,

    defaultVersion: ['1']
  });

  // swagger
  const config = new DocumentBuilder()
    .setTitle('API example')
    .setDescription('The API description')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'Bearer',
        bearerFormat: 'JWT',
        in: 'header',
      },
      'token',
    )
    .addSecurityRequirements('token')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('swagger', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
  //Lấy cổng PORT từ .env thông qua configService.
  await app.listen(configService.get<string>('PORT') ?? 3000);
}
void bootstrap();
