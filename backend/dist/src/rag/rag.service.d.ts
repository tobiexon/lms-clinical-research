import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingService } from './embedding.service';
import { VectorStoreService } from './vector-store.service';
interface RetrievedContext {
    lessonId: string;
    lessonTitle: string;
    courseTitle: string;
    text: string;
    score: number;
}
export declare class RagService {
    private readonly prisma;
    private readonly embeddingService;
    private readonly vectorStore;
    private readonly logger;
    constructor(prisma: PrismaService, embeddingService: EmbeddingService, vectorStore: VectorStoreService);
    indexLesson(lessonId: string): Promise<void>;
    indexCourse(courseId: string): Promise<void>;
    indexAllLessons(): Promise<void>;
    retrieveContext(question: string, courseId?: string, topK?: number): Promise<RetrievedContext[]>;
    deleteEmbeddingsForLesson(lessonId: string): Promise<void>;
    deleteEmbeddingsForCourse(courseId: string): Promise<void>;
    getIndexStats(): Promise<{
        totalLessons: number;
        embeddedLessons: number;
        totalChunks: number;
        vectorStoreStats: any;
    }>;
}
export {};
