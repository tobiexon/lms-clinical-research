import { ConfigService } from '@nestjs/config';
export declare class UploadsService {
    private config;
    constructor(config: ConfigService);
    saveFile(file: Express.Multer.File, folder: string): Promise<string>;
    deleteFile(url: string): Promise<void>;
    validateImageFile(file: Express.Multer.File): boolean;
    validateVideoFile(file: Express.Multer.File): boolean;
    validateDocumentFile(file: Express.Multer.File): boolean;
}
