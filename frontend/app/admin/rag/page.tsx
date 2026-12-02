'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

interface RagStats {
  totalLessons: number;
  embeddedLessons: number;
  totalChunks: number;
  vectorStoreStats: any;
}

export default function AdminRagPage() {
  const [stats, setStats] = useState<RagStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [indexing, setIndexing] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  async function loadStats() {
    try {
      const { data } = await api.get('/admin/rag/stats');
      setStats(data);
    } catch (e: any) {
      setMsg({ type: 'error', text: e?.response?.data?.message || 'Failed to load RAG stats. Is Pinecone configured?' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadStats(); }, []);

  async function indexAll() {
    setIndexing(true);
    setMsg(null);
    try {
      await api.post('/admin/rag/index/all');
      setMsg({ type: 'info', text: 'Indexing started in background. Watch the backend terminal and refresh stats in ~1 minute.' });
    } catch (e: any) {
      setMsg({ type: 'error', text: e?.response?.data?.message || 'Indexing failed.' });
    } finally {
      setIndexing(false);
    }
  }

  async function deleteAll() {
    if (!confirm('Delete ALL embeddings from Pinecone and the database? This cannot be undone.')) return;
    setMsg(null);
    try {
      // Delete per-course using stats data — simple approach: re-index after delete
      setMsg({ type: 'info', text: 'To reset: delete the index in Pinecone dashboard, recreate it, then click Index All Lessons here.' });
    } catch (e: any) {
      setMsg({ type: 'error', text: 'Delete failed.' });
    }
  }

  const pct = stats
    ? stats.totalLessons > 0
      ? Math.round((stats.embeddedLessons / stats.totalLessons) * 100)
      : 0
    : 0;

  const pineconeOk =
    stats?.vectorStoreStats &&
    !stats.vectorStoreStats.error;

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">RAG — AI Tutor Indexing</h1>
        <p className="text-gray-500 mt-1 text-sm">
          Index course lessons into Pinecone so the AI Tutor can answer questions across the full course library.
        </p>
      </div>

      {/* Alert banner */}
      {msg && (
        <div className={`rounded-xl p-4 mb-6 text-sm font-medium border ${
          msg.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
          msg.type === 'error'   ? 'bg-red-50 border-red-200 text-red-800' :
                                   'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          {msg.text}
        </div>
      )}

      {/* Pinecone status */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-5">
        <h2 className="font-semibold text-gray-900 mb-3">Vector Store (Pinecone)</h2>
        {loading ? (
          <p className="text-sm text-gray-400">Loading...</p>
        ) : (
          <div className="flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full ${pineconeOk ? 'bg-green-500' : 'bg-red-400'}`} />
            <span className="text-sm font-medium text-gray-700">
              {pineconeOk ? 'Connected' : 'Not connected'}
            </span>
            {pineconeOk && (
              <span className="text-xs text-gray-400 ml-2">
                {(stats?.vectorStoreStats?.totalVectorCount ?? stats?.vectorStoreStats?.dimension ?? 'Index ready')} {typeof stats?.vectorStoreStats?.totalVectorCount === 'number' ? 'vectors stored' : ''}
              </span>
            )}
            {!pineconeOk && (
              <span className="text-xs text-red-500 ml-2">
                Check PINECONE_API_KEY in backend .env and restart the server
              </span>
            )}
          </div>
        )}
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 text-center">
            <p className="text-3xl font-extrabold text-[#0d2233]">{stats.totalLessons}</p>
            <p className="text-xs text-gray-500 mt-1">Total Lessons</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 text-center">
            <p className={`text-3xl font-extrabold ${stats.embeddedLessons > 0 ? 'text-green-600' : 'text-amber-500'}`}>
              {stats.embeddedLessons}
            </p>
            <p className="text-xs text-gray-500 mt-1">Indexed Lessons</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 text-center">
            <p className="text-3xl font-extrabold text-purple-600">{stats.totalChunks}</p>
            <p className="text-xs text-gray-500 mt-1">Text Chunks</p>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {stats && stats.totalLessons > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 mb-5">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium text-gray-700">Indexing Progress</span>
            <span className={`font-bold ${pct === 100 ? 'text-green-600' : 'text-amber-600'}`}>{pct}%</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-3">
            <div
              className={`h-3 rounded-full transition-all ${pct === 100 ? 'bg-green-500' : 'bg-amber-400'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {stats.embeddedLessons} of {stats.totalLessons} lessons indexed
            {pct === 100 ? ' — RAG fully active ✓' : ' — Index remaining lessons to enable full RAG'}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-5">
        <h2 className="font-semibold text-gray-900 mb-4">Actions</h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={indexAll}
            disabled={indexing || !pineconeOk}
            className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            {indexing ? 'Starting...' : '⚡ Index All Lessons'}
          </button>

          <button
            onClick={loadStats}
            className="border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            🔄 Refresh Stats
          </button>

          <button
            onClick={deleteAll}
            className="border border-red-200 hover:bg-red-50 text-red-600 font-medium px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            🗑 Reset Embeddings
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-3">
          <strong>Index All Lessons</strong> runs in the background — watch the backend terminal for progress, then click Refresh Stats.
        </p>
      </div>

      {/* How to verify RAG is working — hidden on production only */}
      {process.env.NEXT_PUBLIC_APP_ENV !== 'production' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
          <h2 className="font-semibold text-blue-900 mb-3">How to Verify RAG is Working</h2>
          <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
            <li>Click <strong>Index All Lessons</strong> above and wait until <strong>Indexed Lessons</strong> equals <strong>Total Lessons</strong></li>
            <li>Log in as a learner enrolled in any course</li>
            <li>Go to <strong>localhost:3000/learn/[courseId]</strong></li>
            <li>Open the <strong>AI Tutor panel</strong> (purple button in the sidebar)</li>
            <li>Ask a cross-lesson question such as:
              <ul className="list-disc list-inside ml-4 mt-1 space-y-1 text-blue-700">
                <li><em>"What are the differences between Phase I, II and III trials?"</em></li>
                <li><em>"What does MHRA require for a CTA submission?"</em></li>
                <li><em>"Summarise the PI responsibilities across all modules"</em></li>
              </ul>
            </li>
            <li>Check the <strong>backend terminal</strong> — you should see:
              <code className="block mt-1 bg-blue-100 px-3 py-1.5 rounded text-xs font-mono text-blue-900">
                [TutorService] RAG retrieved 5 relevant chunks for question: "..."
              </code>
            </li>
          </ol>
          <p className="text-xs text-blue-600 mt-3">
            If the terminal shows <em>"Using current lesson content (RAG not available)"</em> instead, Pinecone is not connected or no lessons are indexed yet.
          </p>
        </div>
      )}
    </div>
  );
}
