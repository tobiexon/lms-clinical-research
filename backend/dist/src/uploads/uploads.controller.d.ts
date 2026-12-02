import { UploadsService } from './uploads.service';
export declare class UploadsController {
    private uploadsService;
    constructor(uploadsService: UploadsService);
    uploadImage(file: Express.Multer.File): Promise<{
        success: boolean;
        url: string;
        filename: string;
        size: number;
        mimetype: string;
    }>;
    uploadVideo(file: Express.Multer.File): Promise<{
        success: boolean;
        url: string;
        filename: string;
        size: number;
        mimetype: string;
    }>;
    uploadDocument(file: Express.Multer.File): Promise<{
        success: boolean;
        url: string;
        filename: string;
        size: number;
        mimetype: string;
    }>;
    uploadResources(files: Express.Multer.File[]): Promise<{
        success: boolean;
        files: any[];
        count: number;
    }>;
}
