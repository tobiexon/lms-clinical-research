import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingService } from './embedding.service';
import { VectorStoreService } from './vector-store.service';

// ─── Naive HTML → plain text stripper ────────────────────────────────────────
function stripHtml(html: string): string {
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

// ─── Extract plain text from lesson content (JSON or string) ─────────────────
function extractLessonText(content: unknown): string {
  if (!content) return '';
  if (typeof content === 'string') return stripHtml(content);
  if (typeof content === 'object' && content !== null) {
    const obj = content as Record<string, unknown>;
    if (typeof obj.html === 'string') return stripHtml(obj.html);
    if (typeof obj.text === 'string') return obj.text;
    return JSON.stringify(content).slice(0, 8000);
  }
  return '';
}

interface RetrievedContext {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  text: string;
  score: number;
}

/**
 * RagService
 * Main service for RAG operations: indexing lessons and retrieving context
 */
@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStore: VectorStoreService,
  ) {}

  /**
   * Index a single lesson: extract text, chunk, embed, and store in vector DB
   */
  async indexLesson(lessonId: string): Promise<void> {
    this.logger.log(`Indexing lesson ${lessonId}...`);

    // 1. Load lesson with course and module info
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

    // 2. Extract and clean text
    const rawText = extractLessonText(lesson.content);
    if (!rawText || rawText.trim().length < 50) {
      this.logger.warn(`Lesson ${lessonId} has insufficient content. Skipping.`);
      return;
    }

    // 3. Chunk the text
    const chunks = this.embeddingService.chunkText(rawText, 500, 100);
    if (chunks.length === 0) {
      this.logger.warn(`No chunks created for lesson ${lessonId}.`);
      return;
    }

    this.logger.log(`Created ${chunks.length} chunks for lesson ${lessonId}`);

    // 4. Generate embeddings
    const embeddings = await this.embeddingService.generateEmbeddings(chunks);

    // 5. Delete old embeddings from DB and vector store
    await this.deleteEmbeddingsForLesson(lessonId);

    // 6. Prepare vectors for Pinecone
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

    // 7. Upsert to Pinecone
    if (this.vectorStore.isConfigured()) {
      await this.vectorStore.upsertVectors(vectors);
    }

    // 8. Store embedding metadata in PostgreSQL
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

    // 9. Update lesson metadata
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        isEmbedded: true,
        lastEmbeddedAt: new Date(),
      },
    });

    this.logger.log(`Successfully indexed lesson ${lessonId} with ${chunks.length} chunks`);
  }

  /**
   * Index all lessons in a course
   */
  async indexCourse(courseId: string): Promise<void> {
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
      } catch (error) {
        this.logger.error(`Failed to index lesson ${lesson.id}:`, error);
      }
    }

    this.logger.log(`Completed indexing course ${courseId}`);
  }

  /**
   * Index all lessons across all courses
   */
  async indexAllLessons(): Promise<void> {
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
      } catch (error) {
        this.logger.error(`Failed to index lesson ${lesson.id}:`, error);
      }
    }

    this.logger.log('Completed indexing all lessons');
  }

  /**
   * Retrieve relevant context for a question using vector similarity search
   */
  async retrieveContext(
    question: string,
    courseId?: string,
    topK = 5,
  ): Promise<RetrievedContext[]> {
    if (!this.vectorStore.isConfigured()) {
      this.logger.warn('Vector store not configured. Falling back to empty context.');
      return [];
    }

    // 1. Generate embedding for the question
    const queryEmbedding = await this.embeddingService.generateEmbedding(question);

    // 2. Search for similar vectors
    const filter = courseId ? { courseId } : undefined;
    const results = await this.vectorStore.searchSimilar(queryEmbedding, topK, filter);

    // 3. Format and return results
    return results.map((result) => ({
      lessonId: result.metadata.lessonId,
      lessonTitle: result.metadata.lessonTitle,
      courseTitle: result.metadata.courseTitle,
      text: result.metadata.text,
      score: result.score,
    }));
  }

  /**
   * Delete embeddings for a specific lesson
   */
  async deleteEmbeddingsForLesson(lessonId: string): Promise<void> {
    // Delete from PostgreSQL
    await this.prisma.lessonEmbedding.deleteMany({
      where: { lessonId },
    });

    // Delete from Pinecone
    if (this.vectorStore.isConfigured()) {
      await this.vectorStore.deleteByLessonId(lessonId);
    }

    // Update lesson metadata
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        isEmbedded: false,
        lastEmbeddedAt: null,
      },
    });

    this.logger.log(`Deleted embeddings for lesson ${lessonId}`);
  }

  /**
   * Delete embeddings for an entire course
   */
  async deleteEmbeddingsForCourse(courseId: string): Promise<void> {
    // Get all lesson IDs in the course
    const lessons = await this.prisma.lesson.findMany({
      where: {
        module: {
          courseId,
        },
      },
      select: { id: true },
    });

    // Delete from PostgreSQL
    await this.prisma.lessonEmbedding.deleteMany({
      where: {
        lessonId: {
          in: lessons.map((l) => l.id),
        },
      },
    });

    // Delete from Pinecone
    if (this.vectorStore.isConfigured()) {
      await this.vectorStore.deleteByCourseId(courseId);
    }

    // Update lessons metadata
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

  /**
   * Get indexing statistics
   */
  async getIndexStats(): Promise<{
    totalLessons: number;
    embeddedLessons: number;
    totalChunks: number;
    vectorStoreStats: any;
  }> {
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
}
