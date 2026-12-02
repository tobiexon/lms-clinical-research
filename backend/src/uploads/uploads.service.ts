import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { existsSync } from 'fs';

@Injectable()
export class UploadsService {
  constructor(private config: ConfigService) {}

  /**
   * Save uploaded file to local filesystem
   * @param file - Multer file object
   * @param folder - Subfolder (e.g., 'images', 'videos', 'documents')
   * @returns Public URL path to access the file
   */
  async saveFile(file: Express.Multer.File, folder: string): Promise<string> {
    const uploadDir = path.join(process.cwd(), 'uploads', folder);
    
    // Create directory if it doesn't exist
    await fs.mkdir(uploadDir, { recursive: true });
    
    // Generate unique filename with timestamp and sanitized original name
    const timestamp = Date.now();
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filename = `${timestamp}-${sanitizedName}`;
    const filepath = path.join(uploadDir, filename);
    
    // Write file to disk
    await fs.writeFile(filepath, file.buffer);
    
    // Return URL path (relative to backend server)
    return `/uploads/${folder}/${filename}`;
  }

  /**
   * Delete file from filesystem
   * @param url - File URL (e.g., /uploads/images/123-file.jpg)
   */
  async deleteFile(url: string): Promise<void> {
    if (!url) return;
    
    try {
      // Convert URL to filesystem path
      const filepath = path.join(process.cwd(), url);
      
      // Check if file exists
      if (existsSync(filepath)) {
        await fs.unlink(filepath);
      }
    } catch (error) {
      // Silently fail - file might already be deleted or never existed
      console.warn(`Failed to delete file: ${url}`, error.message);
    }
  }

  /**
   * Validate file type for images
   */
  validateImageFile(file: Express.Multer.File): boolean {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    return allowedMimes.includes(file.mimetype);
  }

  /**
   * Validate file type for videos
   */
  validateVideoFile(file: Express.Multer.File): boolean {
    const allowedMimes = [
      'video/mp4',
      'video/mpeg',
      'video/quicktime', // .mov
      'video/x-msvideo', // .avi
      'video/x-ms-wmv',  // .wmv
      'video/webm',
    ];
    return allowedMimes.includes(file.mimetype);
  }

  /**
   * Validate file type for documents
   */
  validateDocumentFile(file: Express.Multer.File): boolean {
    const allowedMimes = [
      'application/pdf',
      'application/msword', // .doc
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/vnd.ms-powerpoint', // .ppt
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
      'application/vnd.ms-excel', // .xls
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'text/plain', // .txt
    ];
    return allowedMimes.includes(file.mimetype);
  }
}
