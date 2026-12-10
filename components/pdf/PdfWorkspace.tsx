'use client';

// Visible part of the workspace: file drop zone plus the list of loaded PDFs.
import { ArrowDownIcon, ArrowUpIcon, FileTextIcon, Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/pdf/options';
import { formatBytes } from '@/lib/pdf/pdf-utils';
import { cn } from '@/lib/utils';
import { FileDrop } from './shared';
import { usePdfWorkspace } from './workspace';

interface PdfWorkspaceProps {
  /** Allow several files (merge). Single-file tools still keep earlier files and pick the active one. */
  readonly multiple?: boolean;
  /** Show move up/down buttons (merge order). */
  readonly reorderable?: boolean;
  readonly label?: string;
  readonly hint?: string;
  readonly disabled?: boolean;
}

export function PdfWorkspace({
  multiple = false,
  reorderable = false,
  label = multiple ? 'Choose PDF files or drop them here' : 'Choose a PDF file or drop it here',
  hint = 'Files stay in this browser tab. They carry over when you switch PDF tools.',
  disabled,
}: PdfWorkspaceProps) {
  const listId = useId();
  const ws = usePdfWorkspace();
  const [notice, setNotice] = useState<string | null>(null);

  async function handleFiles(input: File[]) {
    setNotice(null);
    const result = await ws.addFiles(input);
    if (result.rejected.length > 0) {
      setNotice(`Skipped ${pluralize(result.rejected.length, 'file')} that are not PDFs.`);
    }
  }

  return (
    <div className="space-y-4">
      <FileDrop
        accept="application/pdf,.pdf"
        multiple
        disabled={disabled}
        testId="workspace-input"
        label={label}
        hint={hint}
        onFiles={(files) => void handleFiles(files)}
      />
      {notice && <p className="text-sm text-destructive">{notice}</p>}

      {ws.files.length > 0 && (
        <section aria-labelledby={listId} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 id={listId} className="text-base font-semibold">
              Your files ({ws.files.length})
            </h2>
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={ws.clear}>
              Clear all
            </Button>
          </div>
          <ol className="divide-y rounded-lg border" data-testid="workspace-files">
            {ws.files.map((file, index) => {
              const active = !multiple && file.id === ws.activeFileId;
              return (
                <li
                  key={file.id}
                  className={cn('flex flex-wrap items-center gap-3 p-3', active && 'bg-muted/60')}
                >
                  <FileTextIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    {multiple ? (
                      <p className="truncate font-medium">
                        {index + 1}. {file.name}
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="max-w-full truncate text-left font-medium hover:underline"
                        aria-pressed={active}
                        onClick={() => ws.setActiveFile(file.id)}
                      >
                        {file.name}
                        {active && <span className="sr-only"> (selected)</span>}
                      </button>
                    )}
                    <p className="text-sm text-muted-foreground">
                      <span>
                        {file.pageCount === null
                          ? file.error
                            ? 'Could not read pages'
                            : 'Counting pages...'
                          : pluralize(file.pageCount, 'page')}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatBytes(file.size)}</span>
                    </p>
                    {file.error && <p className="text-sm text-destructive">{file.error}</p>}
                  </div>
                  <div className="flex gap-1">
                    {reorderable && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Move ${file.name} up`}
                          title="Move up"
                          disabled={index === 0 || disabled}
                          onClick={() => ws.moveFile(index, index - 1)}
                        >
                          <ArrowUpIcon aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Move ${file.name} down`}
                          title="Move down"
                          disabled={index === ws.files.length - 1 || disabled}
                          onClick={() => ws.moveFile(index, index + 1)}
                        >
                          <ArrowDownIcon aria-hidden="true" />
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-sm"
                      aria-label={`Remove ${file.name}`}
                      title="Remove"
                      disabled={disabled}
                      onClick={() => ws.removeFile(file.id)}
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
