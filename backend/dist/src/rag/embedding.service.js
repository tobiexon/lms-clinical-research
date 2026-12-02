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
exports.EmbeddingService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
let EmbeddingService = class EmbeddingService {
    constructor(config) {
        this.config = config;
        this.openai = null;
        this.embeddingModel = 'text-embedding-ada-002';
        this.embeddingDimension = 1536;
        const apiKey = this.config.get('OPENAI_API_KEY');
        if (apiKey) {
            this.openai = new openai_1.default({ apiKey });
        }
    }
    async generateEmbeddings(texts) {
        if (!this.openai) {
            throw new common_1.InternalServerErrorException('OpenAI is not configured. Please set OPENAI_API_KEY.');
        }
        if (texts.length === 0)
            return [];
        try {
            const response = await this.openai.embeddings.create({
                model: this.embeddingModel,
                input: texts,
            });
            return response.data.map((item) => item.embedding);
        }
        catch (error) {
            console.error('[EmbeddingService] Error generating embeddings:', error);
            throw new common_1.InternalServerErrorException(`Failed to generate embeddings: ${error.message}`);
        }
    }
    async generateEmbedding(text) {
        const embeddings = await this.generateEmbeddings([text]);
        return embeddings[0];
    }
    chunkText(text, maxTokens = 500, overlapTokens = 100) {
        if (!text || text.trim().length === 0)
            return [];
        const charsPerToken = 4;
        const maxChars = maxTokens * charsPerToken;
        const overlapChars = overlapTokens * charsPerToken;
        const chunks = [];
        const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
        let currentChunk = '';
        for (const sentence of sentences) {
            const trimmedSentence = sentence.trim();
            if (currentChunk.length + trimmedSentence.length < maxChars) {
                currentChunk += (currentChunk ? ' ' : '') + trimmedSentence;
            }
            else {
                if (currentChunk) {
                    chunks.push(currentChunk.trim());
                }
                if (chunks.length > 0 && overlapChars > 0) {
                    const prevChunk = chunks[chunks.length - 1];
                    const overlapText = prevChunk.slice(-overlapChars);
                    currentChunk = overlapText + ' ' + trimmedSentence;
                }
                else {
                    currentChunk = trimmedSentence;
                }
            }
        }
        if (currentChunk.trim()) {
            chunks.push(currentChunk.trim());
        }
        return chunks;
    }
    estimateTokenCount(text) {
        return Math.ceil(text.length / 4);
    }
    getEmbeddingDimension() {
        return this.embeddingDimension;
    }
};
exports.EmbeddingService = EmbeddingService;
exports.EmbeddingService = EmbeddingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], EmbeddingService);
//# sourceMappingURL=embedding.service.js.map