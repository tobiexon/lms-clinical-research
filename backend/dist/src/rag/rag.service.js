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
var RagService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const embedding_service_1 = require("./embedding.service");
const vector_store_service_1 = require("./vector-store.service");
function stripHtml(html) {
    return html
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?(p|div|li|h[1-6]|tr|td|th|blockquote|pre)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
function extractLessonText(content) {
    if (!content)
        return '';
    if (typeof content === 'string')
        return stripHtml(content);
    if (typeof content === 'object' && content !== null) {
        const obj = content;
        if (typeof obj.html === 'string')
            return stripHtml(obj.html);
        if (typeof obj.text === 'string')
            return obj.text;
        return JSON.stringify(content).slice(0, 8000);
    }
    return '';
}
let RagService = RagService_1 = class RagService {
    constructor(prisma, embeddingService, vectorStore) {
        this.prisma = prisma;
        this.embeddingService = embeddingService;
        this.vectorStore = vectorStore;
        this.logger = new common_1.Logger(RagService_1.name);
    }
    async indexLesson(lessonId) {
        this.logger.log(`Indexing lesson ${lessonId}...`);
        const lesson = await this.prisma.lesson.findUnique({
            where: { id: lessonId },
            include: {
                module: {
                    include: {
                        course: {
                            select: { id: true, title: true },
                        },
                    },
                },
            },
        });
        if (!lesson) {
            this.logger.warn(`Lesson ${lessonId} not found.`);
            return;
        }
        const rawText = extractLessonText(lesson.content);
        if (!rawText || rawText.trim().length < 50) {
            this.logger.warn(`Lesson ${lessonId} has insufficient content. Skipping.`);
            return;
        }
        const chunks = this.embeddingService.chunkText(rawText, 500, 100);
        if (chunks.length === 0) {
            this.logger.warn(`No chunks created for lesson ${lessonId}.`);
            return;
        }
        this.logger.log(`Created ${chunks.length} chunks for lesson ${lessonId}`);
        const embeddings = await this.embeddingService.generateEmbeddings(chunks);
        await this.deleteEmbeddingsForLesson(lessonId);
        const vectors = chunks.map((chunkText, index) => ({
            id: `${lessonId}-${index}`,
            values: embeddings[index],
            metadata: {
                lessonId: lesson.id,
                courseId: lesson.module.course.id,
                moduleId: lesson.moduleId,
                chunkIndex: index,
                lessonTitle: lesson.title,
                courseTitle: lesson.module.course.title,
                text: chunkText,
            },
        }));
        if (this.vectorStore.isConfigured()) {
            await this.vectorStore.upsertVectors(vectors);
        }
        const embeddingRecords = chunks.map((chunkText, index) => ({
            lessonId: lesson.id,
            chunkIndex: index,
            chunkText,
            vectorId: `${lessonId}-${index}`,
            tokenCount: this.embeddingService.estimateTokenCount(chunkText),
        }));
        await this.prisma.lessonEmbedding.createMany({
            data: embeddingRecords,
        });
        await this.prisma.lesson.update({
            where: { id: lessonId },
            data: {
                isEmbedded: true,
                lastEmbeddedAt: new Date(),
            },
        });
        this.logger.log(`Successfully indexed lesson ${lessonId} with ${chunks.length} chunks`);
    }
    async indexCourse(courseId) {
        this.logger.log(`Indexing course ${courseId}...`);
        const course = await this.prisma.course.findUnique({
            where: { id: courseId },
            include: {
                modules: {
                    include: {
                        lessons: true,
                    },
                },
            },
        });
        if (!course) {
            this.logger.warn(`Course ${courseId} not found.`);
            return;
        }
        const lessons = course.modules.flatMap((m) => m.lessons);
        this.logger.log(`Found ${lessons.length} lessons in course ${courseId}`);
        for (const lesson of lessons) {
            try {
                await this.indexLesson(lesson.id);
            }
            catch (error) {
                this.logger.error(`Failed to index lesson ${lesson.id}:`, error);
            }
        }
        this.logger.log(`Completed indexing course ${courseId}`);
    }
    async indexAllLessons() {
        this.logger.log('Indexing all lessons...');
        const lessons = await this.prisma.lesson.findMany({
            include: {
                module: {
                    include: {
                        course: {
                            select: { id: true, title: true },
                        },
                    },
                },
            },
        });
        this.logger.log(`Found ${lessons.length} total lessons to index`);
        for (const lesson of lessons) {
            try {
                await this.indexLesson(lesson.id);
            }
            catch (error) {
                this.logger.error(`Failed to index lesson ${lesson.id}:`, error);
            }
        }
        this.logger.log('Completed indexing all lessons');
    }
    async retrieveContext(question, courseId, topK = 5) {
        if (!this.vectorStore.isConfigured()) {
            this.logger.warn('Vector store not configured. Falling back to empty context.');
            return [];
        }
        const queryEmbedding = await this.embeddingService.generateEmbedding(question);
        const filter = courseId ? { courseId } : undefined;
        const results = await this.vectorStore.searchSimilar(queryEmbedding, topK, filter);
        return results.map((result) => ({
            lessonId: result.metadata.lessonId,
            lessonTitle: result.metadata.lessonTitle,
            courseTitle: result.metadata.courseTitle,
            text: result.metadata.text,
            score: result.score,
        }));
    }
    async deleteEmbeddingsForLesson(lessonId) {
        await this.prisma.lessonEmbedding.deleteMany({
            where: { lessonId },
        });
        if (this.vectorStore.isConfigured()) {
            await this.vectorStore.deleteByLessonId(lessonId);
        }
        await this.prisma.lesson.update({
            where: { id: lessonId },
            data: {
                isEmbedded: false,
                lastEmbeddedAt: null,
            },
        });
        this.logger.log(`Deleted embeddings for lesson ${lessonId}`);
    }
    async deleteEmbeddingsForCourse(courseId) {
        const lessons = await this.prisma.lesson.findMany({
            where: {
                module: {
                    courseId,
                },
            },
            select: { id: true },
        });
        await this.prisma.lessonEmbedding.deleteMany({
            where: {
                lessonId: {
                    in: lessons.map((l) => l.id),
                },
            },
        });
        if (this.vectorStore.isConfigured()) {
            await this.vectorStore.deleteByCourseId(courseId);
        }
        await this.prisma.lesson.updateMany({
            where: {
                module: {
                    courseId,
                },
            },
            data: {
                isEmbedded: false,
                lastEmbeddedAt: null,
            },
        });
        this.logger.log(`Deleted embeddings for course ${courseId}`);
    }
    async getIndexStats() {
        const totalLessons = await this.prisma.lesson.count();
        const embeddedLessons = await this.prisma.lesson.count({
            where: { isEmbedded: true },
        });
        const totalChunks = await this.prisma.lessonEmbedding.count();
        const vectorStoreStats = await this.vectorStore.getStats();
        return {
            totalLessons,
            embeddedLessons,
            totalChunks,
            vectorStoreStats,
        };
    }
};
exports.RagService = RagService;
exports.RagService = RagService = RagService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService,
        vector_store_service_1.VectorStoreService])
], RagService);
//# sourceMappingURL=rag.service.js.map