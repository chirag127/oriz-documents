'use client';

// Thumbnail grid for the active workspace file. Used by rotate, reorder, delete and extract tools.
import { type ReactNode, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { usePdfWorkspace } from './workspace';

interface PageGridProps {
  /** Pages in display order (1-based). Defaults to 1..pageCount. */
  readonly pages?: readonly number[];
  /** When true, clicking a page toggles it in the workspace selection. */
  readonly selectable?: boolean;
  /** Clockwise rotation in degrees to preview for a page. */
  readonly rotation?: (page: number) => number;
  /** Extra controls under each thumbnail (for example rotate or move buttons). */
  readonly actions?: (page: number, index: number) => ReactNode;
  /** Optional dimming of pages (for example pages marked for deletion). */
  readonly dimmed?: (page: number) => boolean;
}

export function PageGrid({ pages, selectable = false, rotation, actions, dimmed }: PageGridProps) {
  const ws = usePdfWorkspace();
  const file = ws.activeFile;
  const fileId = file?.id;
  const ready = file !== null && file.pageCount !== null;

  useEffect(() => {
    if (fileId && ready) ws.ensureThumbnails(fileId);
  }, [fileId, ready, ws.ensureThumbnails]);

  if (!file || file.pageCount === null) return null;
  const order = pages ?? Array.from({ length: file.pageCount }, (_, index) => index + 1);

  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      data-testid="page-grid"
    >
      {order.map((page, index) => {
        const url = file.thumbnails[page - 1];
        const selected = ws.selectedPages.has(page);
        const degrees = rotation?.(page) ?? 0;
        const thumb = (
          <span className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-md border bg-muted/40">
            {url ? (
              // biome-ignore lint/performance/noImgElement: local object URL thumbnail, static export
              <img
                src={url}
                alt={`Page ${page}`}
                className="max-h-full max-w-full object-contain transition-transform"
                style={{ transform: `rotate(${degrees}deg)` }}
              />
            ) : (
              <span className="text-xs text-muted-foreground">Page {page}</span>
            )}
          </span>
        );
        return (
          <li
            key={page}
            className={cn('flex flex-col gap-2', dimmed?.(page) && 'opacity-40')}
            data-page={page}
          >
            {selectable ? (
              <button
                type="button"
                aria-pressed={selected}
                aria-label={`Page ${page}${selected ? ', selected' : ''}`}
                onClick={() => ws.togglePage(page)}
                className={cn(
                  'rounded-lg p-1 outline-none ring-offset-2 focus-visible:ring-3 focus-visible:ring-ring/50',
                  selected && 'ring-2 ring-primary',
                )}
              >
                {thumb}
              </button>
            ) : (
              <div className="p-1">{thumb}</div>
            )}
            <div className="flex items-center justify-between gap-1 text-sm">
              <span className="text-muted-foreground">
                {index + 1 !== page ? `${index + 1}. (page ${page})` : `Page ${page}`}
              </span>
              {actions?.(page, index)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
