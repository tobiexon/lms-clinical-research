import { Module } from '@nestjs/common';
import { RagService } from './rag.service';
import { VectorStoreService } from './vector-store.service';
import { EmbeddingService } from './embedding.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [RagService, VectorStoreService, EmbeddingService],
  exports: [RagService, VectorStoreService, EmbeddingService],
})
export class RagModule {}
