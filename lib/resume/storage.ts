import { DEFAULT_ACCENT, emptyResume, isTemplateId, type ResumeData, uid } from './resume';

export const STORAGE_KEY = 'oriz-resume:v1';
export const JD_STORAGE_KEY = 'oriz-resume:jd';

const isStr = (v: unknown): v is string => typeof v === 'string';
const isArr = Array.isArray;

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

/** Coerce arbitrary parsed JSON into a valid ResumeData, filling gaps. Pure. */
export function coerceResume(input: unknown): ResumeData {
  const base = emptyResume();
  if (!input || typeof input !== 'object') return base;
  const o = input as Record<string, unknown>;
  const b = asRecord(o.basics);
  const pick = (v: unknown, d = ''): string => (isStr(v) ? v : d);
  const strings = (v: unknown): string[] => (isArr(v) ? v.filter(isStr) : []);

  return {
    basics: {
      name: pick(b.name),
      title: pick(b.title),
      email: pick(b.email),
      phone: pick(b.phone),
      location: pick(b.location),
      website: pick(b.website),
      linkedin: pick(b.linkedin),
      github: pick(b.github),
      summary: pick(b.summary),
    },
    experience: isArr(o.experience)
      ? o.experience.map((e) => {
          const x = asRecord(e);
          return {
            id: pick(x.id) || uid(),
            company: pick(x.company),
            role: pick(x.role),
            location: pick(x.location),
            start: pick(x.start),
            end: pick(x.end),
            current: x.current === true,
            bullets: strings(x.bullets),
          };
        })
      : [],
    education: isArr(o.education)
      ? o.education.map((e) => {
          const x = asRecord(e);
          return {
            id: pick(x.id) || uid(),
            school: pick(x.school),
            degree: pick(x.degree),
            field: pick(x.field),
            location: pick(x.location),
            start: pick(x.start),
            end: pick(x.end),
            note: pick(x.note),
          };
        })
      : [],
    projects: isArr(o.projects)
      ? o.projects.map((e) => {
          const x = asRecord(e);
          return {
            id: pick(x.id) || uid(),
            name: pick(x.name),
            link: pick(x.link),
            description: pick(x.description),
            bullets: strings(x.bullets),
          };
        })
      : [],
    skills: isArr(o.skills)
      ? o.skills.map((e) => {
          const x = asRecord(e);
          return {
            id: pick(x.id) || uid(),
            category: pick(x.category),
            items: pick(x.items),
          };
        })
      : [],
    template: isTemplateId(o.template) ? o.template : base.template,
    accent: pick(o.accent, DEFAULT_ACCENT),
  };
}

/** Serialize a resume to pretty JSON. Pure. */
export function serialize(r: ResumeData): string {
  return JSON.stringify(r, null, 2);
}

/** Parse JSON text into a validated ResumeData. Throws on invalid JSON. */
export function parseResume(text: string): ResumeData {
  return coerceResume(JSON.parse(text));
}

/** Suggested download filename from the resume name. Pure. */
export function fileName(r: ResumeData, ext: string): string {
  const slug = (r.basics.name || 'resume')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'resume'}.${ext}`;
}

// --- browser-only glue (guarded so it is safe in Node, SSR and private browsing) ---

type StorageKind = 'localStorage' | 'sessionStorage';

function webStorage(kind: StorageKind): Storage | null {
  try {
    const store = (globalThis as { localStorage?: Storage; sessionStorage?: Storage })[kind];
    return store && typeof store.getItem === 'function' ? store : null;
  } catch {
    return null;
  }
}

/** Load the saved draft, or null when none exists, storage is unavailable, or the data is corrupt. */
export function load(): ResumeData | null {
  const store = webStorage('localStorage');
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    return raw ? coerceResume(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Save the draft. Returns false when storage is unavailable or full. */
export function save(r: ResumeData): boolean {
  const store = webStorage('localStorage');
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, serialize(r));
    return true;
  } catch {
    return false;
  }
}

export function clear(): void {
  const store = webStorage('localStorage');
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
}

/** The pasted job description lives only for this browser tab. */
export function loadJobDescription(): string {
  try {
    return webStorage('sessionStorage')?.getItem(JD_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveJobDescription(text: string): void {
  try {
    webStorage('sessionStorage')?.setItem(JD_STORAGE_KEY, text);
  } catch {
    // Storage blocked or full: the job description still works for this render.
  }
}
