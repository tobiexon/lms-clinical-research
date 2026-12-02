# RAG Module Documentation

## Overview

The RAG (Retrieval-Augmented Generation) module provides semantic search capabilities for the LMS AI Tutor. It converts lesson content into vector embeddings and stores them in Pinecone, enabling the tutor to retrieve relevant information from across all courses when answering questions.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         User Question                        │
│              "What is informed consent in trials?"           │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  1. EMBEDDING SERVICE                        │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Generate question embedding using OpenAI          │    │
│  │  text-embedding-ada-002 model                      │    │
│  │  Output: 1536-dimensional vector                   │    │
│  └────────────────────────────────────────────────────┘    │
└──────────────────────────┬──────────────────────────────────┘
                           │ [0.023, -0.451, 0.182, ...]
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                 2. VECTOR STORE SERVICE                      │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Query Pinecone with question embedding            │    │
│  │  Cosine similarity search                          │    │
│  │  Returns top 5 most similar chunks                 │    │
│  └────────────────────────────────────────────────────┘    │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                     3. RAG SERVICE                           │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Retrieve Results:                                 │    │
│  │  • Chunk 1: "Informed consent is..." (score: 0.92)│    │
│  │  • Chunk 2: "Key elements include..." (0.89)      │    │
│  │  • Chunk 3: "Regulatory requirements..." (0.85)   │    │
│  │  • Chunk 4: "Patient information..." (0.82)       │    │
│  │  • Chunk 5: "Documentation standards..." (0.79)   │    │
│  └────────────────────────────────────────────────────┘    │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    4. TUTOR SERVICE                          │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Build context from retrieved chunks               │    │
│  │  Send to GPT-3.5-turbo with question              │    │
│  │  Generate comprehensive answer                     │    │
│  └────────────────────────────────────────────────────┘    │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                      Final Answer                            │
│  "Informed consent in clinical trials is a process where..." │
│  (Drawing from 5 relevant chunks across multiple lessons)    │
└─────────────────────────────────────────────────────────────┘
```

## Module Structure

```
src/rag/
├── embedding.service.ts      # Generates vector embeddings
├── vector-store.service.ts   # Manages Pinecone operations
├── rag.service.ts            # Main RAG orchestration
├── rag.module.ts             # NestJS module definition
└── README.md                 # This file
```

## Services

### EmbeddingService

Handles text-to-vector conversion using OpenAI's embedding models.

**Key Methods:**
- `generateEmbedding(text: string)` - Generate embedding for single text
- `generateEmbeddings(texts: string[])` - Batch generate embeddings
- `chunkText(text: string)` - Split text into chunks with overlap
- `estimateTokenCount(text: string)` - Estimate token usage

**Configuration:**
- Model: `text-embedding-ada-002`
- Dimensions: 1536
- Max chunk size: 500 tokens
- Overlap: 100 tokens

### VectorStoreService

Manages Pinecone vector database operations.

**Key Methods:**
- `upsertVectors(vectors)` - Add/update vectors in Pinecone
- `searchSimilar(queryVector, topK)` - Find similar vectors
- `deleteByLessonId(lessonId)` - Remove lesson vectors
- `deleteByCourseId(courseId)` - Remove course vectors
- `getStats()` - Get index statistics

**Configuration:**
- Index name: `lms-lessons` (configurable via env)
- Metric: Cosine similarity
- Batching: 100 vectors per batch

### RagService

Orchestrates the full RAG pipeline.

**Key Methods:**
- `indexLesson(lessonId)` - Index a single lesson
- `indexCourse(courseId)` - Index all lessons in a course
- `indexAllLessons()` - Index entire content library
- `retrieveContext(question, courseId?, topK?)` - Search for relevant content
- `deleteEmbeddingsForLesson(lessonId)` - Remove lesson embeddings
- `getIndexStats()` - Get indexing statistics

**Process:**
1. Extract text from lesson content (HTML/JSON)
2. Clean and normalize text
3. Chunk into optimal sizes
4. Generate embeddings
5. Store in Pinecone + PostgreSQL
6. Update lesson metadata

## Database Schema

### LessonEmbedding Table

```prisma
model LessonEmbedding {
  id         String   @id @default(cuid())
  lessonId   String
  chunkIndex Int
  chunkText  String   @db.Text
  vectorId   String   @unique
  tokenCount Int
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  lesson Lesson @relation(...)
  
  @@unique([lessonId, chunkIndex])
}
```

**Purpose:**
- Track which lessons are indexed
- Store chunk text for debugging
- Map chunks to Pinecone vector IDs
- Track token usage for cost monitoring

### Updated Lesson Model

```prisma
model Lesson {
  // ... existing fields
  isEmbedded      Boolean   @default(false)
  lastEmbeddedAt  DateTime?
  
  embeddings LessonEmbedding[]
}
```

## Integration Points

### 1. Tutor Module
```typescript
// src/tutor/tutor.service.ts
async ask(dto: AskTutorDto, userId: string) {
  // Retrieve relevant context using RAG
  const contexts = await this.ragService.retrieveContext(
    dto.question,
    course.id,
    5
  );
  
  // Build enhanced context from multiple lessons
  const context = contexts.map(c => c.text).join('\n\n');
  
  // Generate answer with GPT-3.5
  const answer = await this.openai.chat.completions.create({
    messages: [
      { role: 'system', content: systemPrompt + context },
      { role: 'user', content: dto.question }
    ]
  });
}
```

### 2. Admin Module
```typescript
// src/admin/controllers/admin-rag.controller.ts
@Post('index/all')
async indexAll() {
  await this.ragService.indexAllLessons();
  return { message: 'Indexing started' };
}
```

## Environment Variables

```env
# Required for embeddings and chat
OPENAI_API_KEY=sk-...

# Required for vector storage
PINECONE_API_KEY=pcsk_...
PINECONE_ENVIRONMENT=gcp-starter
PINECONE_INDEX_NAME=lms-lessons
```

## Usage Examples

### Index a Single Lesson

```typescript
import { RagService } from './rag/rag.service';

// In a controller or service
await ragService.indexLesson('lesson-id-123');
```

### Search for Relevant Content

```typescript
const results = await ragService.retrieveContext(
  'What is informed consent?',
  'course-id-456',  // Optional: filter by course
  5                  // Number of chunks to retrieve
);

// results = [
//   {
//     lessonId: 'lesson-1',
//     lessonTitle: 'Ethics in Clinical Research',
//     courseTitle: 'GCP Fundamentals',
//     text: 'Informed consent is...',
//     score: 0.92
//   },
//   ...
// ]
```

### Get Indexing Statistics

```typescript
const stats = await ragService.getIndexStats();

// stats = {
//   totalLessons: 150,
//   embeddedLessons: 148,
//   totalChunks: 1432,
//   vectorStoreStats: { ... }
// }
```

## Performance Characteristics

### Indexing
- **Speed**: ~2-3 seconds per lesson
- **Bottleneck**: OpenAI API rate limits
- **Recommendation**: Index in batches, use background jobs

### Retrieval
- **Speed**: ~100-200ms per query
- **Components**:
  - Embedding generation: 50-100ms
  - Pinecone search: 50-100ms
- **Scalability**: Sub-linear with corpus size

### Storage
- **PostgreSQL**: ~1-2KB per chunk (metadata only)
- **Pinecone**: ~6KB per vector (1536 float32 values)
- **Example**: 150 lessons → ~1,500 chunks → ~9MB in Pinecone

## Cost Estimation

### OpenAI Costs

**Embeddings** (text-embedding-ada-002):
- $0.0001 per 1K tokens
- Average lesson: ~2,000 tokens
- Cost per lesson: $0.0002
- 100 lessons: $0.02

**Chat Completions** (gpt-3.5-turbo):
- $0.0015 per 1K input tokens
- $0.002 per 1K output tokens
- With RAG: ~1,500 input + 200 output tokens
- Cost per query: ~$0.003
- 1,000 queries: $3

### Pinecone Costs

**Free Tier** (Starter):
- 1 index
- 1GB storage (~170K vectors of 1536 dimensions)
- Enough for ~10,000 lessons

**Paid Tiers**:
- Standard: $70/month (5M vectors)
- Enterprise: Custom pricing

## Error Handling

### Graceful Degradation

If Pinecone is not configured:
```typescript
if (!this.vectorStore.isConfigured()) {
  console.warn('Vector store not configured. Using fallback.');
  // Fall back to current lesson content only
  return this.getCurrentLessonContent(lessonId);
}
```

The system continues working without RAG, just with reduced context.

### Retry Logic

OpenAI API calls include automatic retry for transient failures:
```typescript
try {
  const embeddings = await this.openai.embeddings.create({...});
} catch (error) {
  if (error.status === 429) {
    // Rate limit - exponential backoff
    await this.sleep(1000);
    return this.generateEmbeddings(texts); // Retry
  }
  throw error;
}
```

## Testing

### Unit Tests

```typescript
describe('EmbeddingService', () => {
  it('should chunk text correctly', () => {
    const text = 'Long text content...';
    const chunks = service.chunkText(text, 500, 100);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].length).toBeLessThanOrEqual(2000); // ~500 tokens
  });
});
```

### Integration Tests

```typescript
describe('RagService', () => {
  it('should index and retrieve lesson content', async () => {
    await ragService.indexLesson('test-lesson-id');
    const results = await ragService.retrieveContext('test question');
    expect(results.length).toBeGreaterThan(0);
  });
});
```

## Monitoring

### Logs to Watch

```
[RagService] Indexing lesson abc123...
[RagService] Created 8 chunks for lesson abc123
[RagService] Successfully indexed lesson abc123 with 8 chunks
[TutorService] RAG retrieved 5 relevant chunks for question: "..."
[VectorStoreService] Successfully upserted 100 vectors
```

### Metrics to Track

1. **Indexing Coverage**: embeddedLessons / totalLessons
2. **Retrieval Quality**: Average similarity scores
3. **Response Time**: End-to-end query latency
4. **Cost**: Embedding API calls + chat completions

## Best Practices

1. **Index during off-peak hours** for large batches
2. **Re-index after content updates** to keep embeddings fresh
3. **Monitor similarity scores** - low scores indicate poor retrieval
4. **Use course filtering** for domain-specific questions
5. **Adjust topK** based on answer quality (5-10 is typical)
6. **Cache frequently asked questions** to reduce API costs
7. **Track user feedback** to improve retrieval over time

## Troubleshooting

### Low Quality Answers

**Symptom**: AI gives generic answers despite indexed content

**Causes & Fixes**:
1. Low similarity scores → Increase topK to 7-10
2. Content not indexed → Check `isEmbedded` flag
3. Poor chunking → Adjust chunk size/overlap
4. Wrong course filter → Remove courseId filter

### Indexing Failures

**Symptom**: Lessons not getting indexed

**Causes & Fixes**:
1. OpenAI rate limits → Add delays between requests
2. Empty content → Check lesson.content is populated
3. Pinecone errors → Verify API key and index exists
4. Database errors → Check PostgreSQL connection

### High Costs

**Symptom**: Unexpected OpenAI charges

**Causes & Fixes**:
1. Re-indexing too often → Only index on content changes
2. Large batch jobs → Use background processing with throttling
3. Debugging with prod API → Use separate test index
4. No caching → Cache common queries

## Future Enhancements

1. **Hybrid Search**: Combine semantic + keyword search
2. **Re-ranking**: Cross-encoder for better relevance
3. **Feedback Loop**: Learn from thumbs up/down
4. **Multi-modal**: Index video transcripts, PDFs
5. **Fine-tuning**: Custom embedding model for domain
6. **Caching**: Redis cache for common queries
7. **Analytics**: Track question patterns and gaps

## References

- [Pinecone Documentation](https://docs.pinecone.io/)
- [OpenAI Embeddings Guide](https://platform.openai.com/docs/guides/embeddings)
- [RAG Best Practices](https://www.pinecone.io/learn/retrieval-augmented-generation/)
- [Vector Search Primer](https://www.pinecone.io/learn/vector-search/)
