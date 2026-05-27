// Provider abstraction. Add OpenAI/Ollama later by implementing AIProvider and
// registering it in ./index.ts — nothing else in the app needs to change.

export interface SummarizeArgs {
  systemInstruction: string;
  userPrompt: string; // assembled research instruction + serialized Reddit data
}

export interface SummarizeResult {
  rawText: string; // raw JSON string the model returned (shown verbatim in the debug panel)
  model: string;
}

export interface AIProvider {
  id: string;
  label: string;
  /** e.g. is the API key configured? Drives the dropdown's enabled state. */
  isAvailable(): boolean;
  /** Each provider owns its own structured-output enforcement (Gemini responseSchema, etc.). */
  summarize(args: SummarizeArgs): Promise<SummarizeResult>;
}
