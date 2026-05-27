import OpenAI from 'openai';
import { CONFIG } from '../config';
import { log } from '../logger';
import type { AIProvider, SummarizeArgs, SummarizeResult } from './types';

// Same Insight shape as the Gemini provider, expressed as OpenAI Structured Outputs.
// strict mode requires additionalProperties:false and every property in `required`.
const jsonSchema = {
  name: 'insights',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      insights: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string' },
            detail: { type: 'string' },
            category: { type: 'string' },
            subreddit: { type: 'string' },
            source_url: { type: 'string' },
            evidence_quote: { type: 'string' },
          },
          required: ['title', 'detail', 'category', 'subreddit', 'source_url', 'evidence_quote'],
        },
      },
    },
    required: ['insights'],
  },
} as const;

export const openaiProvider: AIProvider = {
  id: 'openai',
  label: `OpenAI (${CONFIG.OPENAI_MODEL})`,

  isAvailable() {
    return Boolean(process.env.OPENAI_API_KEY);
  },

  async summarize({ systemInstruction, userPrompt }: SummarizeArgs): Promise<SummarizeResult> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY is not set (add it to .env and restart).');

    const client = new OpenAI({ apiKey });
    const res = await client.chat.completions.create({
      model: CONFIG.OPENAI_MODEL,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_schema', json_schema: jsonSchema },
    });

    const usage = res.usage;
    if (usage) {
      log.debug(
        'llm',
        `openai tokens: prompt=${usage.prompt_tokens} out=${usage.completion_tokens} total=${usage.total_tokens}`,
      );
    }
    return { rawText: res.choices[0]?.message?.content ?? '', model: CONFIG.OPENAI_MODEL };
  },
};
