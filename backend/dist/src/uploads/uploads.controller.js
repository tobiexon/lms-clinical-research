"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UploadsController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../admin/guards/admin.guard");
const uploads_service_1 = require("./uploads.service");
let UploadsController = class UploadsController {
    constructor(uploadsService) {
        this.uploadsService = uploadsService;
    }
    async uploadImage(file) {
        if (!file) {
            throw new common_1.BadRequestException('No file uploaded');
        }
        if (!this.uploadsService.validateImageFile(file)) {
            throw new common_1.BadRequestException('Invalid file type. Only JPG, PNG, GIF, and WebP images are allowed');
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
    async uploadVideo(file) {
        if (!file) {
            throw new common_1.BadRequestException('No file uploaded');
        }
        if (!this.uploadsService.validateVideoFile(file)) {
            throw new common_1.BadRequestException('Invalid file type. Only MP4, AVI, MOV, WMV, and WebM videos are allowed');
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
    async uploadDocument(file) {
        if (!file) {
            throw new common_1.BadRequestException('No file uploaded');
        }
        if (!this.uploadsService.validateDocumentFile(file)) {
            throw new common_1.BadRequestException('Invalid file type. Only PDF, Word, PowerPoint, Excel, and TXT files are allowed');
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
    async uploadResources(files) {
        if (!files || files.length === 0) {
            throw new common_1.BadRequestException('No files uploaded');
        }
        const uploadedFiles = [];
        for (const file of files) {
            let folder = 'resources';
            if (this.uploadsService.validateImageFile(file)) {
                folder = 'images';
            }
            else if (this.uploadsService.validateDocumentFile(file)) {
                folder = 'documents';
            }
            else {
                throw new common_1.BadRequestException(`Invalid file type for: ${file.originalname}`);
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
};
exports.UploadsController = UploadsController;
__decorate([
    (0, common_1.Post)('image'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UploadsController.prototype, "uploadImage", null);
__decorate([
    (0, common_1.Post)('video'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        limits: { fileSize: 500 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UploadsController.prototype, "uploadVideo", null);
__decorate([
    (0, common_1.Post)('document'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        limits: { fileSize: 20 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UploadsController.prototype, "uploadDocument", null);
__decorate([
    (0, common_1.Post)('resources'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('files', 10, {
        limits: { fileSize: 20 * 1024 * 1024 },
    })),
    __param(0, (0, common_1.UploadedFiles)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Array]),
    __metadata("design:returntype", Promise)
], UploadsController.prototype, "uploadResources", null);
exports.UploadsController = UploadsController = __decorate([
    (0, common_1.Controller)('uploads'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    __metadata("design:paramtypes", [uploads_service_1.UploadsService])
], UploadsController);
//# sourceMappingURL=uploads.controller.js.map