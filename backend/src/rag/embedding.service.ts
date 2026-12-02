import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

/**
 * EmbeddingService
 * Generates vector embeddings using OpenAI's text-embedding-ada-002 model
 */
@Injectable()
export class EmbeddingService {
  private openai: OpenAI | null = null;
  private readonly embeddingModel = 'text-embedding-ada-002';
  private readonly embeddingDimension = 1536;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (apiKey) {
      this.openai = new OpenAI({ apiKey });
    }
  }

  /**
   * Generate embeddings for an array of text chunks
   */
  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    if (!this.openai) {
      throw new InternalServerErrorException(
        'OpenAI is not configured. Please set OPENAI_API_KEY.',
      );
    }

    if (texts.length === 0) return [];

    try {
      const response = await this.openai.embeddings.create({
        model: this.embeddingModel,
        input: texts,
      });

      return response.data.map((item) => item.embedding);
    } catch (error: any) {
      console.error('[EmbeddingService] Error generating embeddings:', error);
      throw new InternalServerErrorException(
        `Failed to generate embeddings: ${error.message}`,
      );
    }
  }

  /**
   * Generate embedding for a single text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const embeddings = await this.generateEmbeddings([text]);
    return embeddings[0];
  }

  /**
   * Chunk text into smaller pieces suitable for embedding
   * Target: ~500 tokens per chunk with 100 token overlap
   */
  chunkText(text: string, maxTokens = 500, overlapTokens = 100): string[] {
    if (!text || text.trim().length === 0) return [];

    // Rough estimation: 1 token ≈ 4 characters
    const charsPerToken = 4;
    const maxChars = maxTokens * charsPerToken;
    const overlapChars = overlapTokens * charsPerToken;

    const chunks: string[] = [];
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

    let currentChunk = '';

    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();

      if (currentChunk.length + trimmedSentence.length < maxChars) {
        currentChunk += (currentChunk ? ' ' : '') + trimmedSentence;
      } else {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
        }

        // Start new chunk with overlap from previous chunk
        if (chunks.length > 0 && overlapChars > 0) {
          const prevChunk = chunks[chunks.length - 1];
          const overlapText = prevChunk.slice(-overlapChars);
          currentChunk = overlapText + ' ' + trimmedSentence;
        } else {
          currentChunk = trimmedSentence;
        }
      }
    }

    // Add the last chunk
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }

  /**
   * Estimate token count (rough approximation)
   */
  estimateTokenCount(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  getEmbeddingDimension(): number {
    return this.embeddingDimension;
  }
}
