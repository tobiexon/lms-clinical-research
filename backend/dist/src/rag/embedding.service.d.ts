import { ConfigService } from '@nestjs/config';
export declare class EmbeddingService {
    private readonly config;
    private openai;
    private readonly embeddingModel;
    private readonly embeddingDimension;
    constructor(config: ConfigService);
    generateEmbeddings(texts: string[]): Promise<number[][]>;
    generateEmbedding(text: string): Promise<number[]>;
    chunkText(text: string, maxTokens?: number, overlapTokens?: number): string[];
    estimateTokenCount(text: string): number;
    getEmbeddingDimension(): number;
}
