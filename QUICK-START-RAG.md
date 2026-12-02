# Quick Start: Activate RAG in 5 Minutes

## ⚡ Fast Track Setup

### 1. Install Dependencies (1 minute)
```bash
cd backend
npm install
```

### 2. Update Database (30 seconds)
```bash
npx prisma db push
npx prisma generate
```

### 3. Set Up Pinecone (2 minutes)

**a) Create free account**: https://www.pinecone.io/

**b) Create index** (in Pinecone dashboard):
- Click "Create Index"
- Name: `lms-lessons`
- Dimensions: `1536`
- Metric: `cosine`
- Click "Create Index"

**c) Get API key**:
- Go to "API Keys" tab
- Copy your API key

**d) Update `.env`**:
```env
PINECONE_API_KEY=pcsk_paste_your_key_here
PINECONE_ENVIRONMENT=gcp-starter
PINECONE_INDEX_NAME=lms-lessons
```

### 4. Index Your Content (1-2 minutes)
```bash
npm run rag:index
```

You'll see output like:
```
Starting lesson indexing for RAG...

Before indexing:
  Total lessons: 150
  Embedded lessons: 0
  Total chunks: 0

Indexing all lessons...
[RagService] Indexing lesson xyz...
[RagService] Created 8 chunks for lesson xyz
[RagService] Successfully indexed lesson xyz with 8 chunks
...

After indexing:
  Total lessons: 150
  Embedded lessons: 150
  Total chunks: 1432

✅ Indexing completed successfully!
```

### 5. Test It! (1 minute)
```bash
npm run start:dev
```

Then:
1. Open your LMS frontend
2. Navigate to any lesson
3. Open the AI Tutor
4. Ask a question that spans multiple lessons:
   - "What are the differences between Phase I, II, and III clinical trials?"
   - "Summarize the key points about MHRA approval"

**Check backend terminal** - you should see:
```
[TutorService] RAG retrieved 5 relevant chunks for question: "..."
```

## ✅ That's It!

Your AI Tutor now searches across **all lessons** to answer questions, not just the current one.

## 🎯 What Changed?

### Before
- AI Tutor only knew about the current lesson
- Couldn't answer questions about other topics
- Limited context

### After
- AI Tutor searches all indexed lessons
- Finds relevant content using semantic search
- Provides comprehensive, multi-lesson answers

## 🔍 Verify It's Working

### Check Indexing Status
```bash
curl http://localhost:3001/api/v1/admin/rag/stats \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

Expected response:
```json
{
  "totalLessons": 150,
  "embeddedLessons": 150,
  "totalChunks": 1432,
  "vectorStoreStats": {
    "dimension": 1536,
    "totalVectorCount": 1432
  }
}
```

### Check Backend Logs
When users ask questions, you should see:
```
[TutorService] RAG retrieved 5 relevant chunks for question: "What is..."
```

### Check Pinecone Dashboard
- Go to https://app.pinecone.io/
- Click on `lms-lessons` index
- You should see vector count matching your total chunks

## 🚨 Troubleshooting

### "Pinecone not initialized"
**Fix**: Check PINECONE_API_KEY in `.env`, restart backend

### "No chunks created"
**Fix**: Your lessons might be too short. RAG needs at least 50 characters of content.

### "Rate limit exceeded"
**Fix**: You're indexing too fast. The free tier has rate limits. Wait 1 minute and try again.

### Backend won't start after npm install
**Fix**: 
```bash
rm -rf node_modules package-lock.json
npm install
```

## 📊 What to Expect

### Indexing Time
- Small course (10 lessons): ~30 seconds
- Medium course (50 lessons): ~2 minutes
- Large course (150 lessons): ~5 minutes

### Costs
- Indexing 100 lessons: ~$0.02 (one-time)
- 1,000 questions/month: ~$2.70
- **Total: ~$3/month**

### Storage
- Free Pinecone tier: 1GB (enough for ~1,000 lessons)
- Each lesson: ~1-2KB in vectors

## 🎓 Next Steps

1. **Re-index when you update lessons**:
   ```bash
   npm run rag:index
   ```

2. **Monitor usage** in Pinecone dashboard

3. **Read full documentation**: See `RAG-SETUP.md` for advanced features

4. **Optional improvements**:
   - Auto-index on lesson save
   - Show which lessons the answer came from
   - Add feedback buttons (thumbs up/down)

## 🎉 You're Done!

Your LMS now has enterprise-grade semantic search powering the AI Tutor. Enjoy!
