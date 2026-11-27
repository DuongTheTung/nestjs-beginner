import {
  Controller,
  Post,
  Delete,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
  Headers,
  Query,
} from '@nestjs/common';
import { FilesService } from './files.service';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ResponseMessage, SkipCheckPermission } from '../decorator/customize';
import { ApiBody, ApiConsumes, ApiHeader, ApiQuery, ApiTags } from '@nestjs/swagger';

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ResponseMessage('Upload Single File to MinIO')
  @SkipCheckPermission()
  @UseInterceptors(FileInterceptor('fileUpload'))
  @ApiConsumes('multipart/form-data')
  @ApiHeader({
    name: 'folder_type',
    required: false,
    description:
      'Thư mục lưu file trên MinIO: resume, company, default... (Mặc định: default)',
  })
  @ApiBody({
    description:
      'Chọn file để upload lên MinIO (hỗ trợ: jpg, jpeg, png, gif, pdf, doc, docx < 5MB)',
    schema: {
      type: 'object',
      properties: {
        fileUpload: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Headers('folder_type') folderType?: string,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Vui lòng chọn file để upload (field: fileUpload)',
      );
    }
    return this.filesService.uploadFile(file, folderType);
  }

  @Post('upload-multiple')
  @ResponseMessage('Upload Multiple Files to MinIO')
  @SkipCheckPermission()
  @UseInterceptors(FilesInterceptor('filesUpload', 10))
  @ApiConsumes('multipart/form-data')
  @ApiHeader({
    name: 'folder_type',
    required: false,
    description:
      'Thư mục lưu file trên MinIO: resume, company, default... (Mặc định: default)',
  })
  @ApiBody({
    description:
      'Chọn nhiều file để upload lên MinIO (tối đa 10 files, < 5MB/file)',
    schema: {
      type: 'object',
      properties: {
        filesUpload: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
  })
  async uploadMultipleFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @Headers('folder_type') folderType?: string,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException(
        'Vui lòng chọn ít nhất 1 file để upload (field: filesUpload)',
      );
    }
    return this.filesService.uploadMultipleFiles(files, folderType);
  }

  @Delete()
  @ResponseMessage('Delete File from MinIO')
  @SkipCheckPermission()
  @ApiHeader({
    name: 'folder_type',
    required: false,
    description: 'Thư mục chứa file trên MinIO (Mặc định: default)',
  })
  @ApiQuery({
    name: 'fileName',
    required: true,
    description: 'Tên file cần xóa trên MinIO',
  })
  async deleteFile(
    @Query('fileName') fileName: string,
    @Headers('folder_type') folderType?: string,
  ) {
    if (!fileName) {
      throw new BadRequestException('Vui lòng truyền tên file (fileName)');
    }
    return this.filesService.deleteFile(fileName, folderType);
  }
}
