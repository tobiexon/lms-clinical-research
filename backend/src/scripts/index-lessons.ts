/**
 * Script to index all lessons for RAG
 * Run with: npm run rag:index
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { RagService } from '../rag/rag.service';

async function bootstrap() {
  console.log('Starting lesson indexing for RAG...\n');

  const app = await NestFactory.createApplicationContext(AppModule);
  const ragService = app.get(RagService);

  try {
    // Get initial stats
    const beforeStats = await ragService.getIndexStats();
    console.log('Before indexing:');
    console.log(`  Total lessons: ${beforeStats.totalLessons}`);
    console.log(`  Embedded lessons: ${beforeStats.embeddedLessons}`);
    console.log(`  Total chunks: ${beforeStats.totalChunks}\n`);

    // Index all lessons
    console.log('Indexing all lessons...');
    await ragService.indexAllLessons();

    // Get final stats
    const afterStats = await ragService.getIndexStats();
    console.log('\nAfter indexing:');
    console.log(`  Total lessons: ${afterStats.totalLessons}`);
    console.log(`  Embedded lessons: ${afterStats.embeddedLessons}`);
    console.log(`  Total chunks: ${afterStats.totalChunks}`);
    console.log(`\nVector store stats:`, afterStats.vectorStoreStats);

    console.log('\n✅ Indexing completed successfully!');
  } catch (error) {
    console.error('\n❌ Error during indexing:', error);
    process.exit(1);
  } finally {
    await app.close();
  }
}

bootstrap();
