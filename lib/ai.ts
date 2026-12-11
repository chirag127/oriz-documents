// Shared client-side AI adapter powered by @chirag127/oz-ai and @chirag127/ai-settings.
// Keeps the shared localStorage settings store (order, enabled tiers, BYOK keys, usage meter)
// and allows tests to inject a custom adapter via setAiAdapter().
import {
  type AiSettingsStore,
  createAiSettingsStore,
  createSettingsClient,
  privacyFor,
  strictestPrivacy,
} from '@chirag127/ai-settings';
import type { AiClient, ChatMessage, Privacy } from '@chirag127/oz-ai';
import { type AiFeatureId, aiFeatureFloor } from '@/lib/ai-features';

export interface AiChatOptions {
  /** The app feature, for the user's privacy choice and the app's floor (see lib/ai-features.ts). */
  readonly feature?: AiFeatureId;
  readonly model?: string;
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly signal?: AbortSignal;
  readonly system?: string;
  readonly privacy?: Privacy;
  readonly english?: boolean;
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
  constructor(message = 'AI is unavailable right now. Check Settings or try again in a moment.') {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

let activeAdapter: AiProviderAdapter | null = null;
let sharedStore: AiSettingsStore | null = null;
let sharedClient: (AiClient & { dispose(): void }) | null = null;

export function setAiAdapter(adapter: AiProviderAdapter | null): void {
  activeAdapter = adapter;
}

/** Shared @chirag127/ai-settings store backed by localStorage (in-memory during SSR). */
export function getSharedAiStore(): AiSettingsStore {
  if (!sharedStore) {
    sharedStore = createAiSettingsStore({
      storage: typeof window === 'undefined' ? null : undefined,
    });
  }
  return sharedStore;
}

/** Shared @chirag127/oz-ai client that follows the user's AI settings and records local usage. */
export function getSharedAiClient(): AiClient {
  if (!sharedClient) {
    sharedClient = createSettingsClient(getSharedAiStore(), {
      storage: typeof window === 'undefined' ? null : undefined,
    });
  }
  return sharedClient;
}

/**
 * The privacy level for a request: the strictest of the explicit option, the user's choice for the feature
 * and the app's floor. Without a feature the floor is 'no-log', because every AI input here holds file
 * contents, personal details or money details.
 */
export function resolvePrivacy(feature: AiFeatureId | undefined, explicit?: Privacy): Privacy {
  const settings = getSharedAiStore().get();
  const featureLevel = feature ? privacyFor(settings, feature, aiFeatureFloor(feature)) : 'no-log';
  return strictestPrivacy(featureLevel, explicit);
}

function toOzMessages(messages: readonly AiMessage[], system?: string): ChatMessage[] {
  const out: ChatMessage[] = [];
  if (system) out.push({ role: 'system', content: system });
  for (const m of messages) {
    out.push({ role: m.role, content: m.content });
  }
  return out;
}

export async function complete(prompt: string, options: AiChatOptions = {}): Promise<string> {
  if (activeAdapter) {
    return activeAdapter.complete(prompt, options);
  }
  const messages = toOzMessages([{ role: 'user', content: prompt }], options.system);
  const stream = getSharedAiClient().chat({
    messages,
    signal: options.signal,
    privacy: resolvePrivacy(options.feature, options.privacy),
    english: options.english,
    maxTokens: options.maxTokens,
  });
  return stream.text;
}

export async function chat(messages: readonly AiMessage[], options: AiChatOptions = {}): Promise<string> {
  if (activeAdapter) {
    return activeAdapter.chat(messages, options);
  }
  const ozMessages = toOzMessages(messages, options.system);
  const stream = getSharedAiClient().chat({
    messages: ozMessages,
    signal: options.signal,
    privacy: resolvePrivacy(options.feature, options.privacy),
    english: options.english,
    maxTokens: options.maxTokens,
  });
  return stream.text;
}
