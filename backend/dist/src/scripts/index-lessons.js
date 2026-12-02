"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("../app.module");
const rag_service_1 = require("../rag/rag.service");
async function bootstrap() {
    console.log('Starting lesson indexing for RAG...\n');
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule);
    const ragService = app.get(rag_service_1.RagService);
    try {
        const beforeStats = await ragService.getIndexStats();
        console.log('Before indexing:');
        console.log(`  Total lessons: ${beforeStats.totalLessons}`);
        console.log(`  Embedded lessons: ${beforeStats.embeddedLessons}`);
        console.log(`  Total chunks: ${beforeStats.totalChunks}\n`);
        console.log('Indexing all lessons...');
        await ragService.indexAllLessons();
        const afterStats = await ragService.getIndexStats();
        console.log('\nAfter indexing:');
        console.log(`  Total lessons: ${afterStats.totalLessons}`);
        console.log(`  Embedded lessons: ${afterStats.embeddedLessons}`);
        console.log(`  Total chunks: ${afterStats.totalChunks}`);
        console.log(`\nVector store stats:`, afterStats.vectorStoreStats);
        console.log('\n✅ Indexing completed successfully!');
    }
    catch (error) {
        console.error('\n❌ Error during indexing:', error);
        process.exit(1);
    }
    finally {
        await app.close();
    }
}
bootstrap();
//# sourceMappingURL=index-lessons.js.map