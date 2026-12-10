// Local AI adapter interface matching @chirag127/oz-ai so oz-ai drops in cleanly in phase B.
// Phase A ships a safe stub that degrades gracefully when no provider is configured.

export interface AiChatOptions {
  readonly model?: string;
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly signal?: AbortSignal;
  readonly system?: string;
}

export interface AiMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface AiProviderAdapter {
  complete(prompt: string, options?: AiChatOptions): Promise<string>;
  chat(messages: readonly AiMessage[], options?: AiChatOptions): Promise<string>;
}

export class AiUnavailableError extends Error {
  constructor(message = 'AI drafting is not configured in this build. Edit the text directly instead.') {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

let activeAdapter: AiProviderAdapter | null = null;

export function setAiAdapter(adapter: AiProviderAdapter | null): void {
  activeAdapter = adapter;
}

export async function complete(prompt: string, options: AiChatOptions = {}): Promise<string> {
  if (activeAdapter) {
    return activeAdapter.complete(prompt, options);
  }
  throw new AiUnavailableError();
}

export async function chat(messages: readonly AiMessage[], options: AiChatOptions = {}): Promise<string> {
  if (activeAdapter) {
    return activeAdapter.chat(messages, options);
  }
  throw new AiUnavailableError();
}
