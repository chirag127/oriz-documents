'use client';

import {
  ArrowDownIcon,
  ArrowUpIcon,
  DownloadIcon,
  FileTextIcon,
  LoaderCircleIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
  WandSparklesIcon,
} from 'lucide-react';
import { type ChangeEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  ACCENTS,
  addBullet,
  addItem,
  type BulletSectionKey,
  emptyResume,
  moveItem,
  type ResumeBasics,
  type ResumeData,
  removeBullet,
  removeItem,
  type SectionItem,
  type SectionKey,
  sampleResume,
  setAccent,
  setBasic,
  setBullet,
  setTemplate,
  TEMPLATES,
  updateItem,
  wordCount,
} from '@/lib/resume/resume';
import {
  clear,
  fileName,
  load,
  loadJobDescription,
  parseResume,
  save,
  saveJobDescription,
  serialize,
} from '@/lib/resume/storage';
import { cn } from '@/lib/utils';
import { AiPanel } from './AiPanel';
import { ResumePreview } from './ResumePreview';
import './resume-print.css';

type AiKind = 'rewrite' | 'tailor';
interface AiState {
  readonly key: string;
  readonly busy: boolean;
  readonly error: string;
}
const AI_IDLE: AiState = { key: '', busy: false, error: '' };

/** Trigger a browser download for a Blob. */
function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Builder() {
  const [data, setData] = useState<ResumeData>(emptyResume);
  const [saved, setSaved] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [jd, setJd] = useState('');
  const [ai, setAi] = useState<AiState>(AI_IDLE);
  const [notice, setNotice] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  // Hydrate from storage once, after mount, so the static HTML matches the first client render.
  useEffect(() => {
    const stored = load();
    if (stored) setData(stored);
    setJd(loadJobDescription());
    setHydrated(true);
  }, []);

  // Debounced autosave.
  useEffect(() => {
    if (!hydrated) return;
    setSaved(false);
    const t = setTimeout(() => {
      setSaved(save(data));
    }, 500);
    return () => clearTimeout(t);
  }, [data, hydrated]);

  const update = useCallback((fn: (d: ResumeData) => ResumeData) => setData((d) => fn(d)), []);

  const onJdChange = (text: string) => {
    setJd(text);
    saveJobDescription(text);
  };

  // ---- generic section edits ----
  const add = <K extends SectionKey>(key: K) => update((d) => addItem(d, key));
  const remove = <K extends SectionKey>(key: K, id: string) => update((d) => removeItem(d, key, id));
  const move = <K extends SectionKey>(key: K, id: string, dir: -1 | 1) =>
    update((d) => moveItem(d, key, id, dir));
  const edit = <K extends SectionKey>(key: K, id: string, changes: Partial<SectionItem<K>>) =>
    update((d) => updateItem(d, key, id, changes));
  const editBullet = (key: BulletSectionKey, id: string, i: number, v: string) =>
    update((d) => setBullet(d, key, id, i, v));

  // ---- import / export / print / reset ----
  const exportJson = () => {
    downloadBlob(new Blob([serialize(data)], { type: 'application/json' }), fileName(data, 'json'));
  };
  const importJson = async (file: File) => {
    try {
      setData(parseResume(await file.text()));
      setNotice('');
    } catch {
      setNotice('Could not read that file. Choose a resume JSON file exported from this builder.');
    }
  };
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void importJson(f);
    e.target.value = '';
  };
  const doPrint = () => window.print();
  const loadSample = () => {
    if (window.confirm('Replace the current content with a sample resume?')) setData(sampleResume());
  };
  const reset = () => {
    if (window.confirm('Clear everything? This deletes your saved draft.')) {
      clear();
      setData(emptyResume());
    }
  };

  // ---- AI (lazy import keeps it off the initial bundle) ----
  const hasJd = jd.trim().length > 0;
  const runBulletAi = async (key: string, current: string, kind: AiKind, apply: (out: string) => void) => {
    if (!current.trim()) return;
    setAi({ key, busy: true, error: '' });
    try {
      const mod = await import('@/lib/resume/ai');
      const out = kind === 'tailor' ? await mod.tailorBullet(current, jd) : await mod.rewriteBullet(current);
      if (out) apply(out);
      setAi(AI_IDLE);
    } catch {
      setAi({ key, busy: false, error: 'AI is not available right now. Your text is unchanged.' });
    }
  };
  const runSummaryAi = async () => {
    const bullets = data.experience.flatMap((e) => e.bullets).filter((b) => b.trim());
    if (!data.basics.title.trim() && bullets.length === 0) return;
    setAi({ key: 'summary', busy: true, error: '' });
    try {
      const mod = await import('@/lib/resume/ai');
      const out = await mod.draftSummary(data.basics.title || 'professional', bullets);
      if (out) update((d) => setBasic(d, 'summary', out));
      setAi(AI_IDLE);
    } catch {
      setAi({ key: 'summary', busy: false, error: 'AI is not available right now. Your text is unchanged.' });
    }
  };

  const basicField = (label: string, k: keyof ResumeBasics, type = 'text', autoComplete?: string) => (
    <Field
      label={label}
      value={data.basics[k]}
      onChange={(v) => update((d) => setBasic(d, k, v))}
      type={type}
      autoComplete={autoComplete}
    />
  );

  const words = wordCount(data);

  return (
    <div className="resume-layout grid items-start gap-6 lg:grid-cols-2">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center gap-2 border-b pb-4 lg:col-span-2">
        <Button onClick={doPrint}>
          <PrinterIcon aria-hidden="true" />
          Download PDF
        </Button>
        <Button variant="outline" size="sm" onClick={exportJson}>
          <DownloadIcon aria-hidden="true" />
          Export JSON
        </Button>
        <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
          <UploadIcon aria-hidden="true" />
          Import JSON
        </Button>
        <input
          ref={fileInput}
          id={fileInputId}
          type="file"
          accept="application/json,.json"
          onChange={onFile}
          aria-label="Import resume JSON file"
          className="hidden"
          tabIndex={-1}
        />
        <Button variant="outline" size="sm" onClick={loadSample}>
          <FileTextIcon aria-hidden="true" />
          Load sample
        </Button>
        <Button variant="outline" size="sm" onClick={reset}>
          <RotateCcwIcon aria-hidden="true" />
          Reset
        </Button>
        <span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">{words} words</span>
          <span aria-hidden="true">·</span>
          <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn('size-2 rounded-full', saved ? 'bg-green-600' : 'bg-amber-500')}
            />
            {saved ? 'Saved in this browser' : 'Saving'}
          </span>
        </span>
        {notice && (
          <Alert variant="destructive" className="w-full">
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* Form pane */}
      <div className="no-print grid min-w-0 gap-6">
        <FormSection title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            {basicField('Full name', 'name', 'text', 'name')}
            {basicField('Headline or title', 'title', 'text', 'organization-title')}
            {basicField('Email', 'email', 'email', 'email')}
            {basicField('Phone', 'phone', 'tel', 'tel')}
            {basicField('Location', 'location', 'text', 'address-level2')}
            {basicField('Website', 'website', 'text', 'url')}
            {basicField('LinkedIn', 'linkedin')}
            {basicField('GitHub', 'github')}
          </div>
          <TextField
            label="Summary"
            value={data.basics.summary}
            onChange={(v) => update((d) => setBasic(d, 'summary', v))}
            rows={4}
            placeholder="Two or three sentences: who you are, your edge, and your measured impact."
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={ai.busy || (!data.basics.title.trim() && data.experience.length === 0)}
              onClick={() => void runSummaryAi()}
            >
              {ai.busy && ai.key === 'summary' ? (
                <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <SparklesIcon aria-hidden="true" />
              )}
              Draft summary with AI
            </Button>
            {ai.error && ai.key === 'summary' && (
              <p role="alert" className="text-sm text-destructive">
                {ai.error}
              </p>
            )}
          </div>
        </FormSection>

        <FormSection
          title="Experience"
          hint="Add your most recent role first."
          empty={data.experience.length === 0}
        >
          {data.experience.map((e, idx) => {
            const label = e.role || e.company || `Role ${idx + 1}`;
            return (
              <Entry
                key={e.id}
                title={label}
                onUp={idx > 0 ? () => move('experience', e.id, -1) : undefined}
                onDown={idx < data.experience.length - 1 ? () => move('experience', e.id, 1) : undefined}
                onRemove={() => remove('experience', e.id)}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Role"
                    value={e.role}
                    onChange={(v) => edit('experience', e.id, { role: v })}
                  />
                  <Field
                    label="Company"
                    value={e.company}
                    onChange={(v) => edit('experience', e.id, { company: v })}
                  />
                  <Field
                    label="Location"
                    value={e.location}
                    onChange={(v) => edit('experience', e.id, { location: v })}
                  />
                  <CheckField
                    label="I currently work here"
                    checked={e.current}
                    onChange={(v) => edit('experience', e.id, { current: v })}
                  />
                  <Field
                    label="Start (YYYY-MM)"
                    value={e.start}
                    onChange={(v) => edit('experience', e.id, { start: v })}
                    placeholder="2022-03"
                  />
                  <Field
                    label="End (YYYY-MM)"
                    value={e.end}
                    onChange={(v) => edit('experience', e.id, { end: v })}
                    placeholder="2024-01"
                    disabled={e.current}
                  />
                </div>
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-sm font-medium">Bullets</legend>
                  {e.bullets.map((b, i) => {
                    const key = `exp:${e.id}:${i}`;
                    const n = i + 1;
                    return (
                      // biome-ignore lint/suspicious/noArrayIndexKey: bullets are plain strings without ids
                      <div className="flex items-start gap-2" key={i}>
                        <Textarea
                          aria-label={`${label} bullet ${n}`}
                          value={b}
                          onChange={(ev) => editBullet('experience', e.id, i, ev.target.value)}
                          rows={2}
                          placeholder="Led, shipped or cut something, with a number."
                        />
                        <div className="flex flex-col gap-1">
                          <Button
                            variant="outline"
                            size="xs"
                            disabled={ai.busy || !b.trim()}
                            onClick={() =>
                              void runBulletAi(`${key}:rw`, b, 'rewrite', (out) =>
                                editBullet('experience', e.id, i, out),
                              )
                            }
                            aria-label={`Rewrite bullet ${n} stronger with AI`}
                            title="Rewrite stronger with AI"
                          >
                            {ai.busy && ai.key === `${key}:rw` ? (
                              <LoaderCircleIcon
                                className="animate-spin motion-reduce:animate-none"
                                aria-hidden="true"
                              />
                            ) : (
                              <WandSparklesIcon aria-hidden="true" />
                            )}
                            Rewrite
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            disabled={ai.busy || !b.trim() || !hasJd}
                            onClick={() =>
                              void runBulletAi(`${key}:t`, b, 'tailor', (out) =>
                                editBullet('experience', e.id, i, out),
                              )
                            }
                            aria-label={`Tailor bullet ${n} to the job description with AI`}
                            title={
                              hasJd ? 'Tailor to the pasted job description' : 'Paste a job description first'
                            }
                          >
                            {ai.busy && ai.key === `${key}:t` ? (
                              <LoaderCircleIcon
                                className="animate-spin motion-reduce:animate-none"
                                aria-hidden="true"
                              />
                            ) : (
                              <SparklesIcon aria-hidden="true" />
                            )}
                            Tailor
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => update((d) => removeBullet(d, 'experience', e.id, i))}
                            aria-label={`Remove bullet ${n}`}
                          >
                            <MinusIcon aria-hidden="true" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {ai.error && ai.key.startsWith(`exp:${e.id}:`) && (
                    <p role="alert" className="text-sm text-destructive">
                      {ai.error}
                    </p>
                  )}
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => update((d) => addBullet(d, 'experience', e.id))}
                    >
                      <PlusIcon aria-hidden="true" />
                      Add bullet
                    </Button>
                  </div>
                </fieldset>
              </Entry>
            );
          })}
          <AddButton onClick={() => add('experience')}>Add role</AddButton>
        </FormSection>

        <FormSection
          title="Projects"
          hint="Optional: side projects, open source, notable work."
          empty={data.projects.length === 0}
        >
          {data.projects.map((p, idx) => {
            const label = p.name || `Project ${idx + 1}`;
            return (
              <Entry
                key={p.id}
                title={label}
                onUp={idx > 0 ? () => move('projects', p.id, -1) : undefined}
                onDown={idx < data.projects.length - 1 ? () => move('projects', p.id, 1) : undefined}
                onRemove={() => remove('projects', p.id)}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" value={p.name} onChange={(v) => edit('projects', p.id, { name: v })} />
                  <Field label="Link" value={p.link} onChange={(v) => edit('projects', p.id, { link: v })} />
                </div>
                <Field
                  label="Description"
                  value={p.description}
                  onChange={(v) => edit('projects', p.id, { description: v })}
                />
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-sm font-medium">Highlights</legend>
                  {p.bullets.map((b, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: bullets are plain strings without ids
                    <div className="flex items-start gap-2" key={i}>
                      <Textarea
                        aria-label={`${label} highlight ${i + 1}`}
                        value={b}
                        onChange={(ev) => editBullet('projects', p.id, i, ev.target.value)}
                        rows={1}
                        placeholder="Highlight"
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => update((d) => removeBullet(d, 'projects', p.id, i))}
                        aria-label={`Remove highlight ${i + 1}`}
                      >
                        <MinusIcon aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => update((d) => addBullet(d, 'projects', p.id))}
                    >
                      <PlusIcon aria-hidden="true" />
                      Add highlight
                    </Button>
                  </div>
                </fieldset>
              </Entry>
            );
          })}
          <AddButton onClick={() => add('projects')}>Add project</AddButton>
        </FormSection>

        <FormSection
          title="Education"
          hint="Add degrees, certificates and bootcamps."
          empty={data.education.length === 0}
        >
          {data.education.map((ed, idx) => (
            <Entry
              key={ed.id}
              title={ed.school || `Education ${idx + 1}`}
              onUp={idx > 0 ? () => move('education', ed.id, -1) : undefined}
              onDown={idx < data.education.length - 1 ? () => move('education', ed.id, 1) : undefined}
              onRemove={() => remove('education', ed.id)}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="School"
                  value={ed.school}
                  onChange={(v) => edit('education', ed.id, { school: v })}
                />
                <Field
                  label="Degree"
                  value={ed.degree}
                  onChange={(v) => edit('education', ed.id, { degree: v })}
                />
                <Field
                  label="Field"
                  value={ed.field}
                  onChange={(v) => edit('education', ed.id, { field: v })}
                />
                <Field
                  label="Location"
                  value={ed.location}
                  onChange={(v) => edit('education', ed.id, { location: v })}
                />
                <Field
                  label="Start"
                  value={ed.start}
                  onChange={(v) => edit('education', ed.id, { start: v })}
                  placeholder="2011"
                />
                <Field
                  label="End"
                  value={ed.end}
                  onChange={(v) => edit('education', ed.id, { end: v })}
                  placeholder="2015"
                />
              </div>
              <Field
                label="Note (honours, GPA)"
                value={ed.note}
                onChange={(v) => edit('education', ed.id, { note: v })}
              />
            </Entry>
          ))}
          <AddButton onClick={() => add('education')}>Add education</AddButton>
        </FormSection>

        <FormSection
          title="Skills"
          hint="Group skills by category, for example Languages or Infra."
          empty={data.skills.length === 0}
        >
          {data.skills.map((s, idx) => (
            <div key={s.id} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]">
              <Field
                label={`Category ${idx + 1}`}
                value={s.category}
                onChange={(v) => edit('skills', s.id, { category: v })}
              />
              <Field
                label="Items (comma-separated)"
                value={s.items}
                onChange={(v) => edit('skills', s.id, { items: v })}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => remove('skills', s.id)}
                aria-label={`Remove skill group ${s.category || idx + 1}`}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            </div>
          ))}
          <AddButton onClick={() => add('skills')}>Add skill group</AddButton>
        </FormSection>

        <FormSection title="Template">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Layout</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {TEMPLATES.map((t) => {
                const active = data.template === t.id;
                return (
                  <Button
                    key={t.id}
                    variant={active ? 'secondary' : 'outline'}
                    aria-pressed={active}
                    onClick={() => update((d) => setTemplate(d, t.id))}
                    className={cn(
                      'h-auto flex-col items-start gap-0.5 whitespace-normal py-2 text-left',
                      active && 'ring-2 ring-ring',
                    )}
                  >
                    <span className="font-semibold">{t.name}</span>
                    <span className="text-xs font-normal text-muted-foreground">{t.blurb}</span>
                  </Button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Accent colour</legend>
            <div className="flex flex-wrap items-center gap-3">
              {ACCENTS.map((a) => {
                const active = data.accent === a.value;
                return (
                  <button
                    key={a.value}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${a.name} accent`}
                    title={a.name}
                    onClick={() => update((d) => setAccent(d, a.value))}
                    style={{ background: a.value }}
                    className={cn(
                      'size-8 rounded-full border-2 border-background outline-none ring-offset-2 ring-offset-background transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none',
                      active ? 'scale-110 ring-2 ring-foreground' : 'ring-1 ring-border',
                    )}
                  />
                );
              })}
            </div>
          </fieldset>
        </FormSection>

        <AiPanel data={data} jobDescription={jd} onJobDescriptionChange={onJdChange} />
      </div>

      {/* Preview pane */}
      <section aria-label="Live preview" className="resume-preview-pane min-w-0 lg:sticky lg:top-20">
        <p className="resume-preview-label no-print mb-2 text-sm font-medium text-muted-foreground">
          Live preview
        </p>
        <div className="resume-preview-scroll rounded-xl border bg-muted p-3 sm:p-4 lg:max-h-[calc(100svh-8rem)] lg:overflow-auto">
          <div id="resume-print-root">
            <ResumePreview data={data} />
          </div>
        </div>
      </section>
    </div>
  );
}

// ---- small presentational helpers ----

function FormSection({
  title,
  hint,
  empty,
  children,
}: {
  readonly title: string;
  readonly hint?: string;
  readonly empty?: boolean;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <Card>
        <CardHeader>
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>
          {hint && empty && <CardDescription>{hint}</CardDescription>}
        </CardHeader>
        <CardContent className="gap-4">{children}</CardContent>
      </Card>
    </section>
  );
}

function Entry({
  title,
  onUp,
  onDown,
  onRemove,
  children,
}: {
  readonly title: string;
  readonly onUp?: () => void;
  readonly onDown?: () => void;
  readonly onRemove: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div className="grid gap-4 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="truncate font-medium">{title}</h3>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onUp}
            disabled={!onUp}
            aria-label={`Move ${title} up`}
          >
            <ArrowUpIcon aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onDown}
            disabled={!onDown}
            aria-label={`Move ${title} down`}
          >
            <ArrowDownIcon aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${title}`}>
            <Trash2Icon aria-hidden="true" />
          </Button>
        </div>
      </div>
      {children}
    </div>
  );
}

function AddButton({ onClick, children }: { readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <div>
      <Button variant="outline" size="sm" onClick={onClick}>
        <PlusIcon aria-hidden="true" />
        {children}
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  disabled,
  autoComplete,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly type?: string;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly autoComplete?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete ?? 'off'}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  rows,
  placeholder,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly rows?: number;
  readonly placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function CheckField({
  label,
  checked,
  onChange,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 self-end pb-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-input accent-primary"
      />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
