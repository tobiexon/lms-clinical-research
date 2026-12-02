import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  BadRequestException,
  UploadedFiles,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/guards/admin.guard';
import { UploadsService } from './uploads.service';

@Controller('uploads')
@UseGuards(JwtAuthGuard, AdminGuard) // Only authenticated admins can upload
export class UploadsController {
  constructor(private uploadsService: UploadsService) {}

  /**
   * Upload single image (thumbnails, photos, icons, etc.)
   * Max size: 5MB
   * Allowed: jpg, jpeg, png, gif, webp
   */
  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    }),
  )
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!this.uploadsService.validateImageFile(file)) {
      throw new BadRequestException(
        'Invalid file type. Only JPG, PNG, GIF, and WebP images are allowed',
      );
    }

    const url = await this.uploadsService.saveFile(file, 'images');
    return {
      success: true,
      url,
      filename: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  /**
   * Upload single video (lesson videos, promo videos)
   * Max size: 500MB
   * Allowed: mp4, avi, mov, wmv, webm
   */
  @Post('video')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
    }),
  )
  async uploadVideo(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!this.uploadsService.validateVideoFile(file)) {
      throw new BadRequestException(
        'Invalid file type. Only MP4, AVI, MOV, WMV, and WebM videos are allowed',
      );
    }

    const url = await this.uploadsService.saveFile(file, 'videos');
    return {
      success: true,
      url,
      filename: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  /**
   * Upload single document (PDFs, Word, PowerPoint, Excel)
   * Max size: 20MB
   * Allowed: pdf, doc, docx, ppt, pptx, xls, xlsx, txt
   */
  @Post('document')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
    }),
  )
  async uploadDocument(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!this.uploadsService.validateDocumentFile(file)) {
      throw new BadRequestException(
        'Invalid file type. Only PDF, Word, PowerPoint, Excel, and TXT files are allowed',
      );
    }

    const url = await this.uploadsService.saveFile(file, 'documents');
    return {
      success: true,
      url,
      filename: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  /**
   * Upload multiple files (for lesson downloadable resources)
   * Max files: 10
   * Max size per file: 20MB
   * Allowed: pdf, doc, docx, ppt, pptx, xls, xlsx, txt, images
   */
  @Post('resources')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      limits: { fileSize: 20 * 1024 * 1024 }, // 20MB per file
    }),
  )
  async uploadResources(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded');
    }

    const uploadedFiles = [];

    for (const file of files) {
      // Determine folder based on file type
      let folder = 'resources';
      if (this.uploadsService.validateImageFile(file)) {
        folder = 'images';
      } else if (this.uploadsService.validateDocumentFile(file)) {
        folder = 'documents';
      } else {
        throw new BadRequestException(
          `Invalid file type for: ${file.originalname}`,
        );
      }

      const url = await this.uploadsService.saveFile(file, folder);
      uploadedFiles.push({
        url,
        filename: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
      });
    }

    return {
      success: true,
      files: uploadedFiles,
      count: uploadedFiles.length,
    };
  }
}
