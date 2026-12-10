'use client';

// Shared PDF workspace. Mounted once in app/pdf/layout.tsx, so loaded files, thumbnails and page
// selection survive client-side navigation between PDF tool pages.
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { renderPdfThumbnails } from '@/lib/pdf/browser';
import { isPdfFile } from '@/lib/pdf/options';
import { getPdfPageCount } from '@/lib/pdf/pdf-ops';
import { describeFileError, moveItem } from '@/lib/pdf/pdf-utils';

export interface WorkspaceFile {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly bytes: Uint8Array;
  /** Null while counting, or when the file could not be read (see error). */
  readonly pageCount: number | null;
  readonly error?: string;
  /** True when pdf-lib reported the file as encrypted. */
  readonly encrypted?: boolean;
  /** Object URLs per page (index = page - 1). Empty until ensureThumbnails runs. */
  readonly thumbnails: readonly string[];
  readonly thumbnailsLoading?: boolean;
}

export interface AddFilesResult {
  readonly added: number;
  readonly rejected: readonly string[];
}

export interface PdfWorkspaceApi {
  readonly files: readonly WorkspaceFile[];
  readonly activeFileId: string | null;
  readonly activeFile: WorkspaceFile | null;
  setActiveFile(id: string): void;
  addFiles(files: readonly File[]): Promise<AddFilesResult>;
  removeFile(id: string): void;
  moveFile(from: number, to: number): void;
  clear(): void;
  /** Replaces a file's bytes (for example after rotate), keeps its place, resets thumbnails and selection. */
  replaceFile(id: string, bytes: Uint8Array, name?: string): Promise<void>;
  /** Selected 1-based page numbers of the active file. */
  readonly selectedPages: ReadonlySet<number>;
  togglePage(page: number): void;
  setSelectedPages(pages: readonly number[]): void;
  clearSelection(): void;
  /** Starts rendering thumbnails for a file if they are not there yet. */
  ensureThumbnails(id: string): void;
}

const WorkspaceContext = createContext<PdfWorkspaceApi | null>(null);

function isEncryptedError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /encrypt|password/i.test(text);
}

export function PdfWorkspaceProvider({ children }: { readonly children: ReactNode }) {
  const counter = useRef(0);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [selectedPages, setSelected] = useState<ReadonlySet<number>>(new Set());
  const filesRef = useRef(files);
  filesRef.current = files;

  useEffect(
    () => () => {
      for (const file of filesRef.current) for (const url of file.thumbnails) URL.revokeObjectURL(url);
    },
    [],
  );

  const update = useCallback((id: string, patch: Partial<WorkspaceFile>) => {
    setFiles((prev) => prev.map((file) => (file.id === id ? { ...file, ...patch } : file)));
  }, []);

  const countPages = useCallback(
    async (id: string, bytes: Uint8Array) => {
      try {
        const pageCount = await getPdfPageCount(bytes);
        update(id, { pageCount, error: undefined, encrypted: false });
      } catch (error) {
        update(id, {
          pageCount: null,
          encrypted: isEncryptedError(error),
          error: describeFileError(error),
        });
      }
    },
    [update],
  );

  const addFiles = useCallback(
    async (input: readonly File[]): Promise<AddFilesResult> => {
      const pdfs = input.filter(isPdfFile);
      const rejected = input.filter((file) => !isPdfFile(file)).map((file) => file.name);
      const added: WorkspaceFile[] = [];
      for (const file of pdfs) {
        counter.current += 1;
        added.push({
          id: `pdf-${counter.current}`,
          name: file.name,
          size: file.size,
          bytes: new Uint8Array(await file.arrayBuffer()),
          pageCount: null,
          thumbnails: [],
        });
      }
      if (added.length > 0) {
        setFiles((prev) => [...prev, ...added]);
        setActiveFileId((current) => current ?? added[0]?.id ?? null);
        await Promise.all(added.map((file) => countPages(file.id, file.bytes)));
      }
      return { added: added.length, rejected };
    },
    [countPages],
  );

  const revoke = useCallback((file: WorkspaceFile | undefined) => {
    for (const url of file?.thumbnails ?? []) URL.revokeObjectURL(url);
  }, []);

  const removeFile = useCallback(
    (id: string) => {
      revoke(filesRef.current.find((file) => file.id === id));
      setFiles((prev) => {
        const next = prev.filter((file) => file.id !== id);
        setActiveFileId((current) => (current === id ? (next[0]?.id ?? null) : current));
        return next;
      });
      setSelected(new Set());
    },
    [revoke],
  );

  const clear = useCallback(() => {
    for (const file of filesRef.current) revoke(file);
    setFiles([]);
    setActiveFileId(null);
    setSelected(new Set());
  }, [revoke]);

  const replaceFile = useCallback(
    async (id: string, bytes: Uint8Array, name?: string) => {
      revoke(filesRef.current.find((file) => file.id === id));
      setFiles((prev) =>
        prev.map((file) =>
          file.id === id
            ? {
                ...file,
                bytes,
                name: name ?? file.name,
                size: bytes.byteLength,
                pageCount: null,
                thumbnails: [],
                thumbnailsLoading: false,
              }
            : file,
        ),
      );
      setSelected(new Set());
      await countPages(id, bytes);
    },
    [countPages, revoke],
  );

  const ensureThumbnails = useCallback(
    (id: string) => {
      const file = filesRef.current.find((entry) => entry.id === id);
      if (!file || file.error || file.thumbnailsLoading || file.thumbnails.length > 0) return;
      update(id, { thumbnailsLoading: true });
      const collected: string[] = [];
      renderPdfThumbnails(file.bytes, {
        onPage: (_page, url) => {
          collected.push(url);
          update(id, { thumbnails: [...collected] });
        },
      })
        .then(() => update(id, { thumbnailsLoading: false }))
        .catch((error: unknown) => update(id, { thumbnailsLoading: false, error: describeFileError(error) }));
    },
    [update],
  );

  const api = useMemo<PdfWorkspaceApi>(
    () => ({
      files,
      activeFileId,
      activeFile: files.find((file) => file.id === activeFileId) ?? null,
      setActiveFile: (id) => {
        setActiveFileId(id);
        setSelected(new Set());
      },
      addFiles,
      removeFile,
      moveFile: (from, to) => setFiles((prev) => moveItem(prev, from, to)),
      clear,
      replaceFile,
      selectedPages,
      togglePage: (page) =>
        setSelected((prev) => {
          const next = new Set(prev);
          if (next.has(page)) next.delete(page);
          else next.add(page);
          return next;
        }),
      setSelectedPages: (pages) => setSelected(new Set(pages)),
      clearSelection: () => setSelected(new Set()),
      ensureThumbnails,
    }),
    [files, activeFileId, addFiles, removeFile, clear, replaceFile, selectedPages, ensureThumbnails],
  );

  return <WorkspaceContext.Provider value={api}>{children}</WorkspaceContext.Provider>;
}

export function usePdfWorkspace(): PdfWorkspaceApi {
  const api = useContext(WorkspaceContext);
  if (!api) throw new Error('usePdfWorkspace must be used inside PdfWorkspaceProvider (app/pdf/layout.tsx).');
  return api;
}
