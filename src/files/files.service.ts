import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import * as path from 'path';

@Injectable()
export class FilesService implements OnModuleInit {
  private readonly logger = new Logger(FilesService.name);
  private minioClient: Minio.Client;
  private bucketName: string;
  private endPoint: string;
  private port: number;
  private useSSL: boolean;

  constructor(private readonly configService: ConfigService) {
    this.endPoint = this.configService.get<string>(
      'MINIO_ENDPOINT',
      'localhost',
    );
    this.port = Number(this.configService.get<string>('MINIO_PORT', '9000'));
    this.useSSL =
      this.configService.get<string>('MINIO_USE_SSL', 'false') === 'true';
    this.bucketName = this.configService.get<string>('MINIO_BUCKET', 'images');

    this.minioClient = new Minio.Client({
      endPoint: this.endPoint,
      port: this.port,
      useSSL: this.useSSL,
      accessKey: this.configService.get<string>('MINIO_ACCESS_KEY', 'admin'),
      secretKey: this.configService.get<string>(
        'MINIO_SECRET_KEY',
        'password123',
      ),
    });
  }

  async onModuleInit() {
    await this.ensureBucket();
  }

  private async ensureBucket() {
    try {
      const exists = await this.minioClient.bucketExists(this.bucketName);
      if (!exists) {
        await this.minioClient.makeBucket(this.bucketName, 'us-east-1');
        this.logger.log(`Created MinIO bucket: ${this.bucketName}`);
      }

      // Set public read policy so uploaded files can be viewed/downloaded via URL
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucketName}/*`],
          },
        ],
      };
      await this.minioClient.setBucketPolicy(
        this.bucketName,
        JSON.stringify(policy),
      );
      this.logger.log(`MinIO bucket "${this.bucketName}" is ready`);
    } catch (error) {
      this.logger.error(
        `Failed to initialize MinIO bucket "${this.bucketName}": ${(error as Error).message}`,
      );
    }
  }

  getFileUrl(folder: string, fileName: string): string {
    const protocol = this.useSSL ? 'https' : 'http';
    const cleanFolder = this.sanitizeFolder(folder);
    return `${protocol}://${this.endPoint}:${this.port}/${this.bucketName}/${cleanFolder}/${encodeURIComponent(fileName)}`;
  }

  private sanitizeFolder(folder?: string): string {
    const raw = (folder || 'default').trim();
    return raw.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  }

  async uploadFile(file: Express.Multer.File, folderType?: string) {
    try {
      const folder = this.sanitizeFolder(folderType);
      const extName = path.extname(file.originalname);
      const baseName = path.basename(file.originalname, extName);
      const finalName = `${baseName}-${Date.now()}${extName}`;
      const objectName = `${folder}/${finalName}`;

      await this.minioClient.putObject(
        this.bucketName,
        objectName,
        file.buffer,
        file.size,
        {
          'Content-Type': file.mimetype,
        },
      );

      return {
        fileName: finalName,
        folder,
        bucket: this.bucketName,
        objectName,
        url: this.getFileUrl(folder, finalName),
      };
    } catch (error) {
      this.logger.error(`MinIO upload error: ${(error as Error).message}`);
      throw new InternalServerErrorException(
        'Không thể upload file lên MinIO server',
      );
    }
  }

  async uploadMultipleFiles(
    files: Express.Multer.File[],
    folderType?: string,
  ) {
    const results = await Promise.all(
      files.map((file) => this.uploadFile(file, folderType)),
    );
    return results;
  }

  async deleteFile(fileName: string, folderType?: string) {
    try {
      const folder = this.sanitizeFolder(folderType);
      const objectName = `${folder}/${fileName}`;
      await this.minioClient.removeObject(this.bucketName, objectName);
      return {
        deleted: true,
        objectName,
      };
    } catch (error) {
      this.logger.error(`MinIO delete error: ${(error as Error).message}`);
      throw new InternalServerErrorException(
        'Không thể xóa file trên MinIO server',
      );
    }
  }
}
