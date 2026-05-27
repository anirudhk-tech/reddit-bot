import { GoogleGenAI, Type } from '@google/genai';
import { CONFIG } from '../config';
import { log } from '../logger';
import type { AIProvider, SummarizeArgs, SummarizeResult } from './types';

// Mirrors the Insight shape in shared/types.ts. Gemini enforces this server-side,
// so the model literally cannot return a different structure.
const responseSchema = {
  type: Type.OBJECT,
  properties: {
    insights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          category: { type: Type.STRING },
          subreddit: { type: Type.STRING },
          source_url: { type: Type.STRING },
          evidence_quote: { type: Type.STRING },
        },
        required: ['title', 'detail', 'category', 'subreddit', 'source_url', 'evidence_quote'],
        propertyOrdering: ['title', 'detail', 'category', 'subreddit', 'source_url', 'evidence_quote'],
      },
    },
  },
  required: ['insights'],
};

export const geminiProvider: AIProvider = {
  id: 'gemini',
  label: `Gemini (${CONFIG.GEMINI_MODEL})`,

  isAvailable() {
    return Boolean(process.env.GEMINI_API_KEY);
  },

  async summarize({ systemInstruction, userPrompt }: SummarizeArgs): Promise<SummarizeResult> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set (add it to .env and restart).');

    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model: CONFIG.GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.4,
      },
    });

    const usage = res.usageMetadata;
    if (usage) {
      log.debug(
        'llm',
        `gemini tokens: prompt=${usage.promptTokenCount} out=${usage.candidatesTokenCount} total=${usage.totalTokenCount}`,
      );
    }
    return { rawText: res.text ?? '', model: CONFIG.GEMINI_MODEL };
  },
};
