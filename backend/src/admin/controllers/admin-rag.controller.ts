import { Controller, Post, Get, Delete, Param, UseGuards, Body } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../guards/admin.guard';
import { RagService } from '../../rag/rag.service';

@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin/rag')
export class AdminRagController {
  constructor(private readonly ragService: RagService) {}

  /**
   * GET /api/v1/admin/rag/stats
   * Get RAG indexing statistics
   */
  @Get('stats')
  async getStats() {
    return this.ragService.getIndexStats();
  }

  /**
   * POST /api/v1/admin/rag/index/lesson/:lessonId
   * Index a specific lesson
   */
  @Post('index/lesson/:lessonId')
  async indexLesson(@Param('lessonId') lessonId: string) {
    await this.ragService.indexLesson(lessonId);
    return { message: `Lesson ${lessonId} indexed successfully` };
  }

  /**
   * POST /api/v1/admin/rag/index/course/:courseId
   * Index all lessons in a course
   */
  @Post('index/course/:courseId')
  async indexCourse(@Param('courseId') courseId: string) {
    await this.ragService.indexCourse(courseId);
    return { message: `Course ${courseId} indexed successfully` };
  }

  /**
   * POST /api/v1/admin/rag/index/all
   * Index all lessons across all courses
   */
  @Post('index/all')
  async indexAll() {
    // Run in background since this could take a while
    setImmediate(() => {
      this.ragService.indexAllLessons().catch((error) => {
        console.error('[AdminRagController] Error indexing all lessons:', error);
      });
    });
    
    return { message: 'Indexing all lessons started in background' };
  }

  /**
   * DELETE /api/v1/admin/rag/lesson/:lessonId
   * Delete embeddings for a specific lesson
   */
  @Delete('lesson/:lessonId')
  async deleteLesson(@Param('lessonId') lessonId: string) {
    await this.ragService.deleteEmbeddingsForLesson(lessonId);
    return { message: `Embeddings for lesson ${lessonId} deleted successfully` };
  }

  /**
   * DELETE /api/v1/admin/rag/course/:courseId
   * Delete embeddings for an entire course
   */
  @Delete('course/:courseId')
  async deleteCourse(@Param('courseId') courseId: string) {
    await this.ragService.deleteEmbeddingsForCourse(courseId);
    return { message: `Embeddings for course ${courseId} deleted successfully` };
  }
}
