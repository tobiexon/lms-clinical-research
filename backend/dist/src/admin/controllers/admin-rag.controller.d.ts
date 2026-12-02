import { RagService } from '../../rag/rag.service';
export declare class AdminRagController {
    private readonly ragService;
    constructor(ragService: RagService);
    getStats(): Promise<{
        totalLessons: number;
        embeddedLessons: number;
        totalChunks: number;
        vectorStoreStats: any;
    }>;
    indexLesson(lessonId: string): Promise<{
        message: string;
    }>;
    indexCourse(courseId: string): Promise<{
        message: string;
    }>;
    indexAll(): Promise<{
        message: string;
    }>;
    deleteLesson(lessonId: string): Promise<{
        message: string;
    }>;
    deleteCourse(courseId: string): Promise<{
        message: string;
    }>;
}
