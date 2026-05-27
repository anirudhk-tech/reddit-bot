import type { ProviderInfo } from '../../shared/types';
import { geminiProvider } from './gemini';
import { openaiProvider } from './openai';
import type { AIProvider } from './types';

// The registry. Register new providers here.
const PROVIDERS: Record<string, AIProvider> = {
  [geminiProvider.id]: geminiProvider,
  [openaiProvider.id]: openaiProvider,
};

export function getProvider(id: string): AIProvider {
  const provider = PROVIDERS[id];
  if (!provider) throw new Error(`Unknown provider: "${id}"`);
  return provider;
}

/** Powers the GET /api/providers dropdown. */
export function listProviders(): ProviderInfo[] {
  return Object.values(PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    available: p.isAvailable(),
  }));
}
