'use client';

// Loaded only through LazyAiAssist (next/dynamic), so @chirag127/oz-ai and @chirag127/ai-settings
// stay out of every page's first-load JavaScript.
import { AiAssist, useAiSettings } from '@chirag127/ai-settings';
import { AI_THIRD_PARTY_NOTICE } from '@chirag127/oz-ai';
import { getSharedAiClient, getSharedAiStore, resolvePrivacy } from '@/lib/ai';
import type { AiFeatureId } from '@/lib/ai-features';

export interface AiAssistBoundProps {
  /** The app feature (lib/ai-features.ts). It sets the privacy floor for the default chain. */
  readonly feature: AiFeatureId;
  readonly instruction: string;
  readonly value: string;
  readonly onFill: (text: string) => void;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly showNotice?: boolean;
}

export default function AiAssistBound({
  feature,
  instruction,
  value,
  onFill,
  label,
  disabled,
  showNotice,
}: AiAssistBoundProps) {
  // Re-render when the user changes the privacy level for this feature in settings (any tab).
  useAiSettings(getSharedAiStore());
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <AiAssist
        client={getSharedAiClient()}
        instruction={instruction}
        value={value}
        onFill={onFill}
        label={label}
        privacy={resolvePrivacy(feature)}
        disabled={disabled || value.trim().length === 0}
      />
      {showNotice && <span className="text-xs text-muted-foreground">{AI_THIRD_PARTY_NOTICE}</span>}
    </span>
  );
}
