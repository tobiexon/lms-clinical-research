import { ConfigService } from '@nestjs/config';
interface VectorMetadata {
    lessonId: string;
    courseId: string;
    moduleId: string;
    chunkIndex: number;
    lessonTitle: string;
    courseTitle: string;
    text: string;
    [key: string]: string | number | boolean | null;
}
interface SearchResult {
    id: string;
    score: number;
    metadata: VectorMetadata;
}
export declare class VectorStoreService {
    private readonly config;
    private pinecone;
    private indexName;
    private isInitialized;
    constructor(config: ConfigService);
    upsertVectors(vectors: Array<{
        id: string;
        values: number[];
        metadata: VectorMetadata;
    }>): Promise<void>;
    searchSimilar(queryVector: number[], topK?: number, filter?: Record<string, any>): Promise<SearchResult[]>;
    deleteByLessonId(lessonId: string): Promise<void>;
    deleteByCourseId(courseId: string): Promise<void>;
    isConfigured(): boolean;
    getStats(): Promise<any>;
}
export {};
