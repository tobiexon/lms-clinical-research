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
Object.defineProperty(exports, "__esModule", { value: true });
exports.VectorStoreService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const pinecone_1 = require("@pinecone-database/pinecone");
let VectorStoreService = class VectorStoreService {
    constructor(config) {
        this.config = config;
        this.pinecone = null;
        this.isInitialized = false;
        const apiKey = this.config.get('PINECONE_API_KEY');
        const environment = this.config.get('PINECONE_ENVIRONMENT') || 'gcp-starter';
        this.indexName = this.config.get('PINECONE_INDEX_NAME') || 'lms-lessons';
        if (apiKey) {
            try {
                this.pinecone = new pinecone_1.Pinecone({
                    apiKey,
                });
                this.isInitialized = true;
            }
            catch (error) {
                console.error('[VectorStoreService] Failed to initialize Pinecone:', error);
            }
        }
        else {
            console.warn('[VectorStoreService] PINECONE_API_KEY not set. Vector search will be disabled.');
        }
    }
    async upsertVectors(vectors) {
        if (!this.isInitialized || !this.pinecone) {
            console.warn('[VectorStoreService] Pinecone not initialized. Skipping upsert.');
            return;
        }
        try {
            const index = this.pinecone.index(this.indexName);
            const batchSize = 100;
            for (let i = 0; i < vectors.length; i += batchSize) {
                const batch = vectors.slice(i, i + batchSize);
                await index.upsert(batch);
            }
            console.log(`[VectorStoreService] Successfully upserted ${vectors.length} vectors`);
        }
        catch (error) {
            console.error('[VectorStoreService] Error upserting vectors:', error);
            throw new common_1.InternalServerErrorException(`Failed to upsert vectors: ${error.message}`);
        }
    }
    async searchSimilar(queryVector, topK = 5, filter) {
        if (!this.isInitialized || !this.pinecone) {
            console.warn('[VectorStoreService] Pinecone not initialized. Returning empty results.');
            return [];
        }
        try {
            const index = this.pinecone.index(this.indexName);
            const queryResponse = await index.query({
                vector: queryVector,
                topK,
                includeMetadata: true,
                filter,
            });
            return (queryResponse.matches || []).map((match) => ({
                id: match.id,
                score: match.score || 0,
                metadata: match.metadata,
            }));
        }
        catch (error) {
            console.error('[VectorStoreService] Error searching vectors:', error);
            throw new common_1.InternalServerErrorException(`Failed to search vectors: ${error.message}`);
        }
    }
    async deleteByLessonId(lessonId) {
        if (!this.isInitialized || !this.pinecone) {
            console.warn('[VectorStoreService] Pinecone not initialized. Skipping deletion.');
            return;
        }
        try {
            const index = this.pinecone.index(this.indexName);
            await index.deleteMany({ lessonId });
            console.log(`[VectorStoreService] Deleted vectors for lesson ${lessonId}`);
        }
        catch (error) {
            console.error('[VectorStoreService] Error deleting vectors:', error);
            throw new common_1.InternalServerErrorException(`Failed to delete vectors: ${error.message}`);
        }
    }
    async deleteByCourseId(courseId) {
        if (!this.isInitialized || !this.pinecone) {
            console.warn('[VectorStoreService] Pinecone not initialized. Skipping deletion.');
            return;
        }
        try {
            const index = this.pinecone.index(this.indexName);
            await index.deleteMany({ courseId });
            console.log(`[VectorStoreService] Deleted vectors for course ${courseId}`);
        }
        catch (error) {
            console.error('[VectorStoreService] Error deleting vectors:', error);
            throw new common_1.InternalServerErrorException(`Failed to delete vectors: ${error.message}`);
        }
    }
    isConfigured() {
        return this.isInitialized;
    }
    async getStats() {
        if (!this.isInitialized || !this.pinecone) {
            return { error: 'Pinecone not initialized' };
        }
        try {
            const index = this.pinecone.index(this.indexName);
            const stats = await index.describeIndexStats();
            return stats;
        }
        catch (error) {
            console.error('[VectorStoreService] Error getting stats:', error);
            return { error: error.message };
        }
    }
};
exports.VectorStoreService = VectorStoreService;
exports.VectorStoreService = VectorStoreService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], VectorStoreService);
//# sourceMappingURL=vector-store.service.js.map