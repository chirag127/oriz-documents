// The AI features of this app, with their privacy floors. Plain data with a type-only import, so pages can
// use it without pulling @chirag127/oz-ai or @chirag127/ai-settings into first-load JS.
//
// Every feature here sends file contents, personal details (resume) or money details (invoice), so each
// floor is 'no-log': tiers that may log prompts (gpt4free, GrexLabs, AI Horde) are skipped. The user can make
// a feature stricter ('local') in the shared oriz.in AI settings, never looser.
import type { Privacy } from '@chirag127/oz-ai';

export interface DocsAiFeature {
  readonly id: string;
  readonly label: string;
  readonly floor: Privacy;
}

export const AI_FEATURES = [
  { id: 'pdf-summary', label: 'PDF summary', floor: 'no-log' },
  { id: 'pdf-qa', label: 'PDF questions and answers', floor: 'no-log' },
  { id: 'invoice-lines', label: 'Invoice line items from a description', floor: 'no-log' },
  { id: 'invoice-terms', label: 'Invoice payment terms', floor: 'no-log' },
  { id: 'resume-summary', label: 'Resume summary', floor: 'no-log' },
  { id: 'resume-rewrite', label: 'Resume bullet rewrite', floor: 'no-log' },
  { id: 'resume-tailor', label: 'Resume bullet tailoring', floor: 'no-log' },
  { id: 'cover-letter', label: 'Cover letter draft', floor: 'no-log' },
] as const satisfies readonly DocsAiFeature[];

export type AiFeatureId = (typeof AI_FEATURES)[number]['id'];

/** The app's privacy floor for a feature. */
export function aiFeatureFloor(id: AiFeatureId): Privacy {
  return AI_FEATURES.find((f) => f.id === id)?.floor ?? 'no-log';
}
