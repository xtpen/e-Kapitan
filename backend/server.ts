import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { BARANGAY, knowledgeForPrompt, loadKnowledge, localAnswer, supabaseConfigured, welcomeReply } from './knowledge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// This file runs from backend/ in dev (tsx server.ts) and from backend/dist/ once built.
const RUNNING_BUILD = path.basename(__dirname) === 'dist';
const BACKEND_ROOT = RUNNING_BUILD ? path.dirname(__dirname) : __dirname;

// backend/.env first; the Supabase keys can also come from frontend/.env.local so they live in one place.
dotenv.config({ path: [path.join(BACKEND_ROOT, '.env'), path.resolve(BACKEND_ROOT, '../frontend/.env.local')], quiet: true });
const FRONTEND_DIST = path.resolve(BACKEND_ROOT, '../frontend/dist');
// The built server serves the built app. NODE_ENV=production does the same for the dev entry.
const SERVE_FRONTEND = RUNNING_BUILD || process.env.NODE_ENV === 'production';

// Ask Kap tries these in order. Override with GEMINI_MODELS="model-a,model-b" in backend/.env.
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.8-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest')
  .split(',')
  .map(m => m.trim())
  .filter(Boolean);

async function startServer() {
  const app = express();
  // Hosts such as Cloud Run set PORT; locally it stays 3000 so the Vite proxy finds it.
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // API endpoint for Kap, the chatbot. Its facts come from Supabase (backend/knowledge.ts).
  app.post('/api/ai-assistant', async (req, res) => {
    try {
      const { message, chatHistory } = req.body;
      if (!message || typeof message !== 'string' || message.length > 1000) {
        return res.status(400).json({ error: 'Message is required (up to 1000 characters)' });
      }

      const knowledge = await loadKnowledge();

      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
        try {
          // 12 s per model: a busy model can hang for minutes instead of saying it's busy.
          const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 12_000 } });

          // The last few turns, so follow-up questions ("how much is it?") make sense.
          const history = Array.isArray(chatHistory)
            ? chatHistory
                .slice(-6)
                .filter((m: any) => m && typeof m.content === 'string')
                .map((m: any) => `${m.role === 'user' ? 'Resident' : 'Kap'}: ${m.content.slice(0, 500)}`)
                .join('\n')
            : '';

          const prompt = `System Instructions:
${knowledgeForPrompt(knowledge)}
${history ? `\nConversation so far:\n${history}\n` : ''}
Resident's question: "${message}"

Answer the resident's question following the rules above.`;

          // Busy models ("high demand") are common on the free plan, so try the next one before giving up.
          for (const model of GEMINI_MODELS) {
            try {
              const response = await ai.models.generateContent({ model, contents: prompt });
              if (response.text) return res.json({ reply: response.text, source: 'gemini-ai' });
            } catch (apiError: any) {
              console.warn(`Gemini (${model}) failed:`, String(apiError?.message).slice(0, 200));
            }
          }
          console.warn('All Gemini models failed, falling back to the staff answers.');
        } catch (apiError: any) {
          console.warn('Gemini API call failed, falling back to the staff answers:', apiError?.message);
        }
      }

      // Without the AI model: the closest staff answer, service or app guide, or a short reply.
      const firstMessage = !Array.isArray(chatHistory) || !chatHistory.some((m: any) => m?.role === 'user');
      return res.json({
        reply: localAnswer(message, knowledge) ?? welcomeReply(message, knowledge, firstMessage),
        source: 'knowledge-base',
      });
    } catch (err: any) {
      console.error('Error in /api/ai-assistant:', err);
      res.status(500).json({ error: 'Internal server error processing query' });
    }
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Unknown API routes get a JSON 404, never the app's HTML page.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}` });
  });

  const indexHtml = path.join(FRONTEND_DIST, 'index.html');
  if (SERVE_FRONTEND && fs.existsSync(indexHtml)) {
    // Built app: hashed assets can be cached for a long time; index.html must always be fresh.
    app.use(express.static(FRONTEND_DIST, { index: false, maxAge: '1y', immutable: true }));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  } else {
    if (SERVE_FRONTEND) {
      console.warn(`Frontend build not found at ${FRONTEND_DIST}. Run "npm run build" from the project root first.`);
    }
    app.get('/', (req, res) => {
      res.send('eKapitan API Server is running. In dev mode, run the Vite server in the frontend directory.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`eKapitan server running on http://0.0.0.0:${PORT}${SERVE_FRONTEND ? ' (serving the built app)' : ''}`);
    loadKnowledge(); // warm the cache so the first question is quick
    if (!supabaseConfigured()) console.warn(`Kap (Barangay ${BARANGAY} chatbot) has no Supabase keys, so it can only give general replies.`);
  });
}

startServer();
