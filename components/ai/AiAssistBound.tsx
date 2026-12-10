'use client';

// Loaded only through LazyAiAssist (next/dynamic), so @chirag127/oz-ai and @chirag127/ai-settings
// stay out of every page's first-load JavaScript.
import { AiAssist } from '@chirag127/ai-settings';
import { AI_THIRD_PARTY_NOTICE } from '@chirag127/oz-ai';
import { getSharedAiClient } from '@/lib/ai';

export interface AiAssistBoundProps {
  readonly instruction: string;
  readonly value: string;
  readonly onFill: (text: string) => void;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly showNotice?: boolean;
}

export default function AiAssistBound({
  instruction,
  value,
  onFill,
  label,
  disabled,
  showNotice,
}: AiAssistBoundProps) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <AiAssist
        client={getSharedAiClient()}
        instruction={instruction}
        value={value}
        onFill={onFill}
        label={label}
        disabled={disabled || value.trim().length === 0}
      />
      {showNotice && <span className="text-xs text-muted-foreground">{AI_THIRD_PARTY_NOTICE}</span>}
    </span>
  );
}
