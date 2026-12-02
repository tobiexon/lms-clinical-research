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
exports.AdminRagController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../guards/admin.guard");
const rag_service_1 = require("../../rag/rag.service");
let AdminRagController = class AdminRagController {
    constructor(ragService) {
        this.ragService = ragService;
    }
    async getStats() {
        return this.ragService.getIndexStats();
    }
    async indexLesson(lessonId) {
        await this.ragService.indexLesson(lessonId);
        return { message: `Lesson ${lessonId} indexed successfully` };
    }
    async indexCourse(courseId) {
        await this.ragService.indexCourse(courseId);
        return { message: `Course ${courseId} indexed successfully` };
    }
    async indexAll() {
        setImmediate(() => {
            this.ragService.indexAllLessons().catch((error) => {
                console.error('[AdminRagController] Error indexing all lessons:', error);
            });
        });
        return { message: 'Indexing all lessons started in background' };
    }
    async deleteLesson(lessonId) {
        await this.ragService.deleteEmbeddingsForLesson(lessonId);
        return { message: `Embeddings for lesson ${lessonId} deleted successfully` };
    }
    async deleteCourse(courseId) {
        await this.ragService.deleteEmbeddingsForCourse(courseId);
        return { message: `Embeddings for course ${courseId} deleted successfully` };
    }
};
exports.AdminRagController = AdminRagController;
__decorate([
    (0, common_1.Get)('stats'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "getStats", null);
__decorate([
    (0, common_1.Post)('index/lesson/:lessonId'),
    __param(0, (0, common_1.Param)('lessonId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "indexLesson", null);
__decorate([
    (0, common_1.Post)('index/course/:courseId'),
    __param(0, (0, common_1.Param)('courseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "indexCourse", null);
__decorate([
    (0, common_1.Post)('index/all'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "indexAll", null);
__decorate([
    (0, common_1.Delete)('lesson/:lessonId'),
    __param(0, (0, common_1.Param)('lessonId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "deleteLesson", null);
__decorate([
    (0, common_1.Delete)('course/:courseId'),
    __param(0, (0, common_1.Param)('courseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminRagController.prototype, "deleteCourse", null);
exports.AdminRagController = AdminRagController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard),
    (0, common_1.Controller)('admin/rag'),
    __metadata("design:paramtypes", [rag_service_1.RagService])
], AdminRagController);
//# sourceMappingURL=admin-rag.controller.js.map