import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { PrismaService } from '../prisma/prisma.service';
import { RagService } from '../rag/rag.service';
import { AskTutorDto } from './tutor.dto';

// ─── Naive HTML → plain text stripper ────────────────────────────────────────
function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|li|h[1-6]|tr|td|th|blockquote|pre)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ─── Extract plain text from lesson content (JSON or string) ─────────────────
function extractLessonText(content: unknown): string {
  if (!content) return '';
  if (typeof content === 'string') return stripHtml(content);
  // Handle Prisma Json field — may be stored as { html: '...' }
  if (typeof content === 'object' && content !== null) {
    const obj = content as Record<string, unknown>;
    if (typeof obj.html === 'string') return stripHtml(obj.html);
    if (typeof obj.text === 'string') return obj.text;
    return JSON.stringify(content).slice(0, 8000);
  }
  return '';
}

// Cap context to ~6 000 chars so we stay well within the model's context window
const MAX_CONTEXT_CHARS = 6000;

@Injectable()
export class TutorService {
  private openai: OpenAI | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly ragService: RagService,
  ) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (apiKey) {
      this.openai = new OpenAI({ apiKey });
    }
  }

  async ask(dto: AskTutorDto, userId: string): Promise<{ answer: string }> {
    // 1. Validate OpenAI is configured
    if (!this.openai) {
      throw new InternalServerErrorException(
        'LMS Tutor is not configured. Please contact support.',
      );
    }

    // 2. Load lesson and its course
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: dto.lessonId },
      include: {
        module: {
          include: {
            course: { select: { id: true, slug: true, title: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found.');
    }

    const course = lesson.module.course;

    // 3. Verify the user is enrolled in this course
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId, courseId: course.id },
      },
    });

    if (!enrollment) {
      throw new BadRequestException(
        'You must be enrolled in this course to use the LMS Tutor.',
      );
    }

    // 4. Build context using RAG (Retrieval-Augmented Generation)
    let context = '';
    let ragUsed = false;

    try {
      // Try to retrieve relevant context using vector similarity search
      const retrievedContexts = await this.ragService.retrieveContext(
        dto.question,
        course.id,
        5, // retrieve top 5 most relevant chunks
      );

      if (retrievedContexts.length > 0) {
        ragUsed = true;
        // Build context from retrieved chunks
        const contextParts = retrievedContexts.map(
          (ctx, idx) => `[Chunk ${idx + 1} - ${ctx.lessonTitle}]\n${ctx.text}`,
        );
        context = contextParts.join('\n\n---\n\n').slice(0, MAX_CONTEXT_CHARS);
        
        console.log(`[TutorService] RAG retrieved ${retrievedContexts.length} relevant chunks for question: "${dto.question}"`);
      }
    } catch (error) {
      console.warn('[TutorService] RAG retrieval failed, falling back to current lesson:', error);
    }

    // 5. Fallback: If RAG didn't return results, use current lesson content
    if (!ragUsed || !context) {
      const rawText = extractLessonText(lesson.content);
      context = rawText.slice(0, MAX_CONTEXT_CHARS);
      console.log('[TutorService] Using current lesson content (RAG not available)');
    }

    const lessonTitle = lesson.title;
    const moduleTitle = lesson.module.title;
    const courseTitle = course.title;

    // 6. Build the system prompt with RAG-enhanced context
    const systemPrompt = `You are an expert AI tutor for the course "${courseTitle}".
You are currently helping a learner who is studying the lesson "${lessonTitle}" in module "${moduleTitle}".

Your role:
- Answer questions based on the relevant course content provided below${ragUsed ? ' (retrieved from multiple lessons using semantic search)' : ''}
- Explain concepts clearly using plain language appropriate for the learner's level
- Reference specific information from the content when answering
- If the question is not covered by the content, say so and provide a general accurate answer
- Keep answers concise but complete — typically 150–350 words
- Use bullet points or numbered lists when explaining steps or multiple concepts
- Do NOT invent facts or make up information not supported by the content or your training data

${ragUsed ? 'RELEVANT COURSE CONTENT (from multiple lessons):' : 'CURRENT LESSON CONTENT:'}
---
${context || 'No structured lesson content available — answer from your general clinical research knowledge.'}
---

Respond in plain, readable prose. Do not use markdown headers (## / ###) in your answer.`;

    // 7. Call OpenAI with enhanced context
    try {
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: dto.question },
        ],
        max_tokens: 600,
        temperature: 0.3,
      });

      const answer =
        completion.choices[0]?.message?.content?.trim() ??
        'I was unable to generate an answer. Please try again.';

      return { answer };
    } catch (err: any) {
      // Always log the full error details to Render/server logs for diagnosis
      const status: number = err?.status ?? err?.statusCode ?? 0;
      const msg: string = err?.message ?? '';
      const errorBody = err?.error ?? err?.response?.data ?? {};
      const errorType: string = errorBody?.error?.type ?? errorBody?.type ?? '';
      const errorCode: string = errorBody?.error?.code ?? errorBody?.code ?? '';

      console.error('[TutorService] OpenAI error details:', {
        status,
        message: msg,
        type: errorType,
        code: errorCode,
        raw: JSON.stringify(errorBody).slice(0, 500),
      });

      if (status === 401 || msg.toLowerCase().includes('api key') || msg.toLowerCase().includes('authentication') || errorCode === 'invalid_api_key') {
        throw new InternalServerErrorException(
          'AI Tutor: Invalid API key. Please update OPENAI_API_KEY in Render environment variables.',
        );
      }

      if (status === 429) {
        // Distinguish between rate limit (RPM/TPM) and billing quota exhaustion
        const isQuotaExhausted =
          errorCode === 'insufficient_quota' ||
          errorType === 'insufficient_quota' ||
          msg.toLowerCase().includes('quota') ||
          msg.toLowerCase().includes('exceeded your current quota');

        if (isQuotaExhausted) {
          throw new InternalServerErrorException(
            'AI Tutor: OpenAI free credit has been used up. Please add billing at platform.openai.com/settings/billing.',
          );
        }

        // Rate limit (too many requests per minute) — temporary
        throw new InternalServerErrorException(
          'AI Tutor: Rate limit reached. Please wait 10 seconds and try again.',
        );
      }

      if (status === 404 || errorCode === 'model_not_found') {
        throw new InternalServerErrorException(
          'AI Tutor: Model unavailable. Please contact support.',
        );
      }

      throw new InternalServerErrorException(
        `AI Tutor error (${status || 'unknown'}): ${msg || 'Please try again.'}`,
      );
    }
  }
}
