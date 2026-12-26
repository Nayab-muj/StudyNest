import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const STYLE_INSTRUCTIONS: Record<string, string> = {
  beginner:
    'Explain as if teaching a complete beginner using clear analogies, everyday examples, and zero unexplained jargon.',
  simple:
    'Use simple, direct English with short sentences and clear bullet points so a student can grasp it quickly.',
  detailed:
    'Provide a thorough, well-structured academic explanation with definitions, mechanisms, nuance, and illustrative examples.',
  exam_ready:
    'Format as an exam-ready model answer: crisp definition, key points/headings, formulas or examples where relevant, and a quick takeaway.',
  step_by_step:
    'Break the explanation into numbered logical steps from first principles to the final result, explaining why each step works.',
};

const chatSchema = z.object({
  userMessage: z.string().min(1).max(6000),
  style: z.enum(['beginner', 'simple', 'detailed', 'exam_ready', 'step_by_step']).default('simple'),
  subjectName: z.string().max(120).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(12000),
      }),
    )
    .max(20)
    .default([]),
  sourceDocument: z
    .object({
      title: z.string().max(200),
      text: z.string().max(35000).optional(),
      mimeType: z.string().max(100).optional(),
      base64Data: z.string().max(8500000).optional(),
    })
    .optional(),
});

const studyKitSchema = z.object({
  mode: z.enum(['summary', 'flashcards', 'quiz', 'revision_notes']),
  topic: z.string().max(6000).optional(),
  subjectName: z.string().max(120).optional(),
  count: z.number().int().min(3).max(12).default(6),
  sourceDocument: z
    .object({
      title: z.string().max(200),
      text: z.string().max(35000).optional(),
      mimeType: z.string().max(100).optional(),
      base64Data: z.string().max(8500000).optional(),
    })
    .optional(),
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key appears invalid or lacks permission. Check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached right now. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: msg || 'Failed to generate AI response.',
  };
}

const app = express();
app.use(express.json({ limit: '10mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', aiConfigured: Boolean(getGeminiClient()) });
});

app.post('/api/ai/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request payload.', details: parsed.error.flatten() });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check the Secrets panel in Settings.',
    });
    return;
  }

  const { userMessage, style, subjectName, history, sourceDocument } = parsed.data;
  const hasDocText = Boolean(sourceDocument?.text && sourceDocument.text.trim().length > 0);
  const hasDocBinary = Boolean(sourceDocument?.base64Data && sourceDocument?.mimeType);
  const isSourceBased = hasDocText || hasDocBinary;

  const systemInstruction = [
    'You are StudyNest AI, a supportive, rigorous college study tutor.',
    subjectName ? `Current subject context: ${subjectName}.` : '',
    STYLE_INSTRUCTIONS[style] || STYLE_INSTRUCTIONS.simple,
    isSourceBased
      ? `The student attached study material titled "${sourceDocument?.title || 'Uploaded Document'}". Prioritize answering from that material first. Explicitly distinguish what comes directly from the attached material ("From your document:") versus broader background knowledge ("General explanation:"). If the material does not contain the answer, say so clearly before offering a general explanation.`
      : 'No study document is attached; provide a clear general academic explanation.',
    'Use clean Markdown formatting (headings, bullet points, bold terms, code blocks where useful).',
    'Never claim your answer is guaranteed error-free; when answering factual, mathematical, or exam-critical questions, encourage students to cross-check against their official syllabus or textbook.',
    'Stay focused, accurate, and student-friendly.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputBlocks: Array<Record<string, unknown>> = [];

  if (history.length > 0) {
    const transcript = history
      .slice(-12)
      .map((m) => `${m.role === 'user' ? 'Student' : 'StudyNest AI'}: ${m.content}`)
      .join('\n\n');
    inputBlocks.push({
      type: 'text',
      text: `Conversation context:\n${transcript}\n\nRespond to the student's latest message below.`,
    });
  }

  if (hasDocBinary && sourceDocument?.base64Data && sourceDocument.mimeType) {
    const isImage = sourceDocument.mimeType.startsWith('image/');
    inputBlocks.push({
      type: isImage ? 'image' : 'document',
      mime_type: sourceDocument.mimeType,
      data: sourceDocument.base64Data,
    });
  } else if (hasDocText && sourceDocument?.text) {
    inputBlocks.push({
      type: 'text',
      text: `Attached Study Material ("${sourceDocument.title}"):\n"""\n${sourceDocument.text}\n"""`,
    });
  }

  inputBlocks.push({
    type: 'text',
    text: `Student question: ${userMessage}`,
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: systemInstruction,
      store: false,
    });

    const reply = interaction.output_text?.trim() || 'I could not generate a response. Please try rephrasing your question.';
    res.json({
      reply,
      isSourceBased,
      sourceTitle: isSourceBased ? sourceDocument?.title || 'Uploaded Document' : null,
      style,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    console.error('[/api/ai/chat] error:', err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/generate-study-kit', async (req, res) => {
  const parsed = studyKitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request payload.', details: parsed.error.flatten() });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check the Secrets panel in Settings.',
    });
    return;
  }

  const { mode, topic, subjectName, count, sourceDocument } = parsed.data;
  const hasDocText = Boolean(sourceDocument?.text && sourceDocument.text.trim().length > 0);
  const hasDocBinary = Boolean(sourceDocument?.base64Data && sourceDocument?.mimeType);
  const isSourceBased = hasDocText || hasDocBinary;

  if (!isSourceBased && (!topic || topic.trim().length < 2)) {
    res.status(400).json({ error: 'Please provide either a topic or upload a study document.' });
    return;
  }

  const inputBlocks: Array<Record<string, unknown>> = [];
  if (hasDocBinary && sourceDocument?.base64Data && sourceDocument.mimeType) {
    const isImage = sourceDocument.mimeType.startsWith('image/');
    inputBlocks.push({
      type: isImage ? 'image' : 'document',
      mime_type: sourceDocument.mimeType,
      data: sourceDocument.base64Data,
    });
  } else if (hasDocText && sourceDocument?.text) {
    inputBlocks.push({
      type: 'text',
      text: `Source Study Material ("${sourceDocument.title}"):\n"""\n${sourceDocument.text}\n"""`,
    });
  }

  try {
    if (mode === 'summary') {
      inputBlocks.push({
        type: 'text',
        text: `Generate a clear, structured academic summary${topic ? ` focusing on: ${topic}` : ' of the attached study material'}${subjectName ? ` for ${subjectName}` : ''}. Return JSON matching the schema.`,
      });
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: 'You are StudyNest AI. Summarize study material accurately into concise, exam-helpful JSON sections. Distinguish clearly if relying on source text vs general knowledge.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              overview: { type: 'string' },
              keyConcepts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['term', 'explanation'],
                },
              },
              examTakeaways: { type: 'array', items: { type: 'string' } },
              practiceQuestions: { type: 'array', items: { type: 'string' } },
            },
            required: ['title', 'overview', 'keyConcepts', 'examTakeaways', 'practiceQuestions'],
          },
        },
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ mode, isSourceBased, data });
      return;
    }

    if (mode === 'flashcards') {
      inputBlocks.push({
        type: 'text',
        text: `Create exactly ${count} high-yield study flashcards${topic ? ` on: ${topic}` : ' from the attached study material'}${subjectName ? ` for ${subjectName}` : ''}. Keep fronts crisp questions/terms and backs concise, accurate answers.`,
      });
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: 'You are StudyNest AI. Generate concise, college-level flashcards in JSON.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    front: { type: 'string' },
                    back: { type: 'string' },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['title', 'cards'],
          },
        },
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ mode, isSourceBased, data });
      return;
    }

    if (mode === 'quiz') {
      inputBlocks.push({
        type: 'text',
        text: `Create exactly ${count} multiple-choice practice questions${topic ? ` on: ${topic}` : ' from the attached study material'}${subjectName ? ` for ${subjectName}` : ''}. Each question must have 4 distinct options, a 0-based correctIndex (0-3), and a clear explanation of why the correct option is right and why wrong answers are incorrect.`,
      });
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: 'You are StudyNest AI. Generate challenging, unambiguous college MCQs in JSON.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ mode, isSourceBased, data });
      return;
    }

    // revision_notes
    inputBlocks.push({
      type: 'text',
      text: `Write concise, exam-ready Markdown revision notes${topic ? ` covering: ${topic}` : ' based on the attached study material'}${subjectName ? ` for ${subjectName}` : ''}. Include definitions, key comparisons or steps, formulas/examples if applicable, and a quick-review checklist at the bottom.`,
    });
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: 'You are StudyNest AI. Write well-organized Markdown revision notes tailored for quick college exam revision.',
      store: false,
    });
    res.json({
      mode,
      isSourceBased,
      data: {
        title: sourceDocument?.title || topic || 'Revision Notes',
        markdown: interaction.output_text?.trim() || '',
      },
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    console.error('[/api/ai/generate-study-kit] error:', err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyNest server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyNest server:', err);
  process.exit(1);
});
