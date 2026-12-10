'use client';

import dynamic from 'next/dynamic';
import type { AiAssistBoundProps } from './AiAssistBound';

const Bound = dynamic(() => import('./AiAssistBound'), {
  ssr: false,
  loading: () => (
    <button
      type="button"
      disabled
      className="inline-flex h-9 items-center rounded-md border bg-background px-3 text-sm font-medium opacity-50"
    >
      AI assist
    </button>
  ),
});

/** AI button from @chirag127/ai-settings (consent once per device, then the oz-ai client-side chain). */
export function LazyAiAssist(props: AiAssistBoundProps) {
  return <Bound {...props} />;
}

export type { AiAssistBoundProps };
