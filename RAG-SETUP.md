# RAG System Setup Guide

This LMS now includes a **Retrieval-Augmented Generation (RAG)** system that enhances the AI Tutor with semantic search across all course content.

## 🎯 What is RAG?

RAG combines:
- **Vector Embeddings**: Course content is converted to numerical vectors
- **Semantic Search**: Questions are matched with relevant content using similarity
- **LLM Generation**: The AI tutor uses retrieved context to generate accurate answers

**Benefits:**
- ✅ Answers questions across multiple lessons, not just the current one
- ✅ Finds relevant content even when exact keywords don't match
- ✅ Provides more accurate and contextual responses
- ✅ Scales to large course libraries

## 📦 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     User Question                        │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│  1. Generate Question Embedding (OpenAI)                │
│     text-embedding-ada-002 → 1536-dim vector           │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│  2. Semantic Search (Pinecone)                          │
│     Find top 5 most similar lesson chunks               │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│  3. Build Context from Retrieved Chunks                 │
│     Combine relevant content from multiple lessons      │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│  4. Generate Answer (GPT-3.5-turbo)                     │
│     Use context + question → coherent answer            │
└─────────────────────────────────────────────────────────┘
```

## 🚀 Setup Instructions

### 1. Install Dependencies

```bash
cd backend
npm install
```

This will install:
- `@pinecone-database/pinecone` - Vector database client
- `langchain` - LLM framework utilities
- `openai` - OpenAI API client (already installed)

### 2. Set Up Pinecone (Vector Database)

1. **Sign up for Pinecone**: https://www.pinecone.io/
2. **Create a free account** (includes 1 index + 1GB storage)
3. **Create an index**:
   - Index name: `lms-lessons`
   - Dimensions: `1536` (required for OpenAI's text-embedding-ada-002)
   - Metric: `cosine`
   - Cloud: `gcp-starter` (free tier)

4. **Get your API key**: Dashboard → API Keys → Create API Key

5. **Update `.env`**:
```env
PINECONE_API_KEY=your_pinecone_api_key_here
PINECONE_ENVIRONMENT=gcp-starter
PINECONE_INDEX_NAME=lms-lessons
```

### 3. Update Database Schema

```bash
cd backend
npx prisma db push
```

This creates the `lesson_embeddings` table to track indexed content.

### 4. Index Your Course Content

**Option A: Index all lessons (recommended for first setup)**
```bash
npm run rag:index
```

**Option B: Use Admin API endpoints** (requires admin authentication)

Index a specific course:
```bash
POST /api/v1/admin/rag/index/course/{courseId}
```

Index a specific lesson:
```bash
POST /api/v1/admin/rag/index/lesson/{lessonId}
```

Index all courses:
```bash
POST /api/v1/admin/rag/index/all
```

Get indexing stats:
```bash
GET /api/v1/admin/rag/stats
```

## 📊 How It Works

### Content Indexing Flow

1. **Extract Text**: Lesson content (HTML/JSON) is converted to plain text
2. **Chunk Text**: Content is split into ~500-token chunks with 100-token overlap
3. **Generate Embeddings**: Each chunk is converted to a 1536-dimensional vector using OpenAI's `text-embedding-ada-002`
4. **Store Vectors**: Embeddings are stored in Pinecone with metadata (lessonId, courseId, title, text)
5. **Track Status**: PostgreSQL records which lessons are indexed

### Query Flow

1. **User asks a question** in the AI Tutor
2. **Question is embedded** using the same embedding model
3. **Semantic search** finds the 5 most similar content chunks across all lessons
4. **Context is built** from retrieved chunks
5. **GPT-3.5-turbo generates an answer** using the relevant context

## 🔧 Configuration

### Environment Variables

```env
# Required: OpenAI API key (for embeddings + chat completion)
OPENAI_API_KEY=sk-...

# Required: Pinecone credentials
PINECONE_API_KEY=pcsk_...
PINECONE_ENVIRONMENT=gcp-starter
PINECONE_INDEX_NAME=lms-lessons
```

### Tunable Parameters

In `backend/src/rag/embedding.service.ts`:
- `maxTokens`: Chunk size (default: 500 tokens)
- `overlapTokens`: Overlap between chunks (default: 100 tokens)

In `backend/src/tutor/tutor.service.ts`:
- `topK`: Number of chunks to retrieve (default: 5)

## 🧪 Testing

### Test RAG Retrieval

```bash
# Get indexing stats
curl http://localhost:3001/api/v1/admin/rag/stats \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"

# Index a course
curl -X POST http://localhost:3001/api/v1/admin/rag/index/course/COURSE_ID \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Test AI Tutor with RAG

1. Enroll in a course
2. Go to any lesson
3. Open AI Tutor panel
4. Ask questions that span multiple lessons:
   - "What are the main differences between Phase I, II, and III clinical trials?"
   - "How does MHRA approval process work?"
   - "Summarize the key ethical considerations in clinical research"

Check the backend logs to see RAG in action:
```
[TutorService] RAG retrieved 5 relevant chunks for question: "..."
```

## 📈 Monitoring & Maintenance

### Check Indexing Status

```bash
GET /api/v1/admin/rag/stats
```

Response:
```json
{
  "totalLessons": 150,
  "embeddedLessons": 148,
  "totalChunks": 1432,
  "vectorStoreStats": {
    "dimension": 1536,
    "indexFullness": 0.12,
    "totalVectorCount": 1432
  }
}
```

### Re-index Content

When you update lesson content, re-index affected lessons:

```bash
# Re-index specific lesson
POST /api/v1/admin/rag/index/lesson/{lessonId}

# Re-index entire course
POST /api/v1/admin/rag/index/course/{courseId}
```

### Delete Embeddings

```bash
# Delete lesson embeddings
DELETE /api/v1/admin/rag/lesson/{lessonId}

# Delete course embeddings
DELETE /api/v1/admin/rag/course/{courseId}
```

## 💰 Cost Estimates

### OpenAI Costs

**Embeddings** (text-embedding-ada-002):
- $0.0001 per 1,000 tokens
- Average lesson: ~2,000 tokens → $0.0002 per lesson
- 100 lessons indexed: ~$0.02

**Chat Completions** (gpt-3.5-turbo):
- $0.0015 per 1,000 input tokens
- $0.002 per 1,000 output tokens
- Average query with RAG: ~1,500 tokens input, 200 tokens output → $0.0027 per question

**Monthly estimate** (100 lessons, 1,000 questions/month):
- Indexing: $0.02 (one-time)
- Questions: $2.70/month
- **Total: ~$3/month**

### Pinecone Costs

**Free Tier** (Starter plan):
- 1 index
- 1GB storage (~1M vectors)
- Sufficient for most LMS deployments

**Paid Tiers** (if you exceed free tier):
- Standard: $70/month (5M vectors)
- Enterprise: Custom pricing

## 🔍 Troubleshooting

### "Pinecone not initialized" Warning

**Cause**: `PINECONE_API_KEY` not set or invalid

**Fix**: 
1. Check `.env` file has correct Pinecone credentials
2. Restart backend: `npm run start:dev`

### "RAG retrieval failed, falling back to current lesson"

**Cause**: 
- Pinecone index doesn't exist
- Lessons not indexed yet
- Network issue

**Fix**:
1. Verify Pinecone index exists: https://app.pinecone.io/
2. Run indexing: `npm run rag:index`
3. Check backend logs for errors

### Empty/Poor Quality Answers

**Cause**: 
- Lessons not indexed
- Content is too short/sparse
- Chunking parameters need adjustment

**Fix**:
1. Check indexing status: `GET /api/v1/admin/rag/stats`
2. Ensure `embeddedLessons > 0`
3. Review lesson content quality
4. Adjust `topK` parameter (try 7-10 instead of 5)

## 🎓 Best Practices

1. **Index after bulk content updates**: Re-index courses when you add/update multiple lessons
2. **Monitor embedding costs**: OpenAI embeddings are cheap but scale with content volume
3. **Test with real questions**: Verify RAG returns relevant context for your specific domain
4. **Adjust chunk size**: If answers miss key info, try larger chunks (600-800 tokens)
5. **Use course filtering**: Pass `courseId` to limit search scope for course-specific questions

## 🚀 Next Steps

### Advanced Features to Consider

1. **Hybrid Search**: Combine semantic + keyword search
2. **Re-ranking**: Use a cross-encoder to re-rank retrieved chunks
3. **User Feedback**: Track thumbs up/down to improve retrieval
4. **Citation Links**: Show which lessons the answer came from
5. **Multi-modal RAG**: Index video transcripts, PDFs, images
6. **Fine-tuning**: Train a custom embedding model on your domain

### Alternative Vector Stores

If you want to avoid Pinecone dependency:
- **Weaviate**: Open-source, self-hosted
- **Qdrant**: Fast, Rust-based vector DB
- **pgvector**: PostgreSQL extension (keep everything in one DB)
- **ChromaDB**: Simple, embedded vector DB

## 📚 Resources

- [Pinecone Documentation](https://docs.pinecone.io/)
- [OpenAI Embeddings Guide](https://platform.openai.com/docs/guides/embeddings)
- [RAG Best Practices](https://www.pinecone.io/learn/retrieval-augmented-generation/)
- [LangChain RAG Tutorial](https://js.langchain.com/docs/tutorials/rag/)

## 🆘 Support

For issues or questions:
1. Check backend logs: `docker logs lms-backend` or check terminal output
2. Review Pinecone dashboard for vector count/errors
3. Test with simple questions first before complex queries
4. Open an issue on GitHub with logs and error messages
