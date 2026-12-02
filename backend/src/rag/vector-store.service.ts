import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pinecone } from '@pinecone-database/pinecone';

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

/**
 * VectorStoreService
 * Manages vector storage and retrieval using Pinecone
 */
@Injectable()
export class VectorStoreService {
  private pinecone: Pinecone | null = null;
  private indexName: string;
  private isInitialized = false;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('PINECONE_API_KEY');
    const environment = this.config.get<string>('PINECONE_ENVIRONMENT') || 'gcp-starter';
    this.indexName = this.config.get<string>('PINECONE_INDEX_NAME') || 'lms-lessons';

    if (apiKey) {
      try {
        this.pinecone = new Pinecone({
          apiKey,
        });
        this.isInitialized = true;
      } catch (error: any) {
        console.error('[VectorStoreService] Failed to initialize Pinecone:', error);
      }
    } else {
      console.warn('[VectorStoreService] PINECONE_API_KEY not set. Vector search will be disabled.');
    }
  }

  /**
   * Upsert vectors into Pinecone
   */
  async upsertVectors(
    vectors: Array<{
      id: string;
      values: number[];
      metadata: VectorMetadata;
    }>,
  ): Promise<void> {
    if (!this.isInitialized || !this.pinecone) {
      console.warn('[VectorStoreService] Pinecone not initialized. Skipping upsert.');
      return;
    }

    try {
      const index = this.pinecone.index(this.indexName);
      
      // Pinecone recommends batching upserts in groups of 100
      const batchSize = 100;
      for (let i = 0; i < vectors.length; i += batchSize) {
        const batch = vectors.slice(i, i + batchSize);
        await index.upsert(batch);
      }

      console.log(`[VectorStoreService] Successfully upserted ${vectors.length} vectors`);
    } catch (error: any) {
      console.error('[VectorStoreService] Error upserting vectors:', error);
      throw new InternalServerErrorException(
        `Failed to upsert vectors: ${error.message}`,
      );
    }
  }

  /**
   * Search for similar vectors
   */
  async searchSimilar(
    queryVector: number[],
    topK = 5,
    filter?: Record<string, any>,
  ): Promise<SearchResult[]> {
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
        metadata: match.metadata as unknown as VectorMetadata,
      }));
    } catch (error: any) {
      console.error('[VectorStoreService] Error searching vectors:', error);
      throw new InternalServerErrorException(
        `Failed to search vectors: ${error.message}`,
      );
    }
  }

  /**
   * Delete vectors by lesson ID
   */
  async deleteByLessonId(lessonId: string): Promise<void> {
    if (!this.isInitialized || !this.pinecone) {
      console.warn('[VectorStoreService] Pinecone not initialized. Skipping deletion.');
      return;
    }

    try {
      const index = this.pinecone.index(this.indexName);
      
      // Delete all vectors with this lessonId
      await index.deleteMany({ lessonId });

      console.log(`[VectorStoreService] Deleted vectors for lesson ${lessonId}`);
    } catch (error: any) {
      console.error('[VectorStoreService] Error deleting vectors:', error);
      throw new InternalServerErrorException(
        `Failed to delete vectors: ${error.message}`,
      );
    }
  }

  /**
   * Delete vectors by course ID
   */
  async deleteByCourseId(courseId: string): Promise<void> {
    if (!this.isInitialized || !this.pinecone) {
      console.warn('[VectorStoreService] Pinecone not initialized. Skipping deletion.');
      return;
    }

    try {
      const index = this.pinecone.index(this.indexName);
      
      // Delete all vectors with this courseId
      await index.deleteMany({ courseId });

      console.log(`[VectorStoreService] Deleted vectors for course ${courseId}`);
    } catch (error: any) {
      console.error('[VectorStoreService] Error deleting vectors:', error);
      throw new InternalServerErrorException(
        `Failed to delete vectors: ${error.message}`,
      );
    }
  }

  /**
   * Check if Pinecone is properly configured
   */
  isConfigured(): boolean {
    return this.isInitialized;
  }

  /**
   * Get index stats
   */
  async getStats(): Promise<any> {
    if (!this.isInitialized || !this.pinecone) {
      return { error: 'Pinecone not initialized' };
    }

    try {
      const index = this.pinecone.index(this.indexName);
      const stats = await index.describeIndexStats();
      return stats;
    } catch (error: any) {
      console.error('[VectorStoreService] Error getting stats:', error);
      return { error: error.message };
    }
  }
}
