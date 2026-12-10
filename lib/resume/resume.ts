// Resume data model and pure helpers. No DOM and no I/O, so everything here is unit-testable.

export interface ResumeBasics {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  summary: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  start: string;
  end: string;
  current: boolean;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  field: string;
  location: string;
  start: string;
  end: string;
  note: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  link: string;
  description: string;
  bullets: string[];
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string;
}

export type TemplateId = 'ledger' | 'compact' | 'modern' | 'classic';

export interface ResumeData {
  basics: ResumeBasics;
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  skills: SkillGroup[];
  template: TemplateId;
  accent: string;
}

export interface TemplateInfo {
  readonly id: TemplateId;
  readonly name: string;
  readonly blurb: string;
}

export const TEMPLATES: readonly TemplateInfo[] = [
  { id: 'ledger', name: 'Ledger', blurb: 'Editorial serif masthead, single column' },
  { id: 'compact', name: 'Compact', blurb: 'Dense one-page, tight leading' },
  { id: 'modern', name: 'Modern', blurb: 'Sans, sidebar accents, airy' },
  { id: 'classic', name: 'Classic', blurb: 'Times-like, centred header' },
];

export const DEFAULT_TEMPLATE: TemplateId = 'ledger';
export const DEFAULT_ACCENT = '#b3541e';

export interface AccentInfo {
  readonly value: string;
  readonly name: string;
}

export const ACCENTS: readonly AccentInfo[] = [
  { value: '#b3541e', name: 'Rust' },
  { value: '#14213d', name: 'Navy' },
  { value: '#1b5e20', name: 'Green' },
  { value: '#6a1b9a', name: 'Purple' },
  { value: '#0d47a1', name: 'Blue' },
  { value: '#37474f', name: 'Slate' },
];

export function isTemplateId(value: unknown): value is TemplateId {
  return TEMPLATES.some((t) => t.id === value);
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(8, '0');
}

export function emptyResume(): ResumeData {
  return {
    basics: {
      name: '',
      title: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      summary: '',
    },
    experience: [],
    education: [],
    projects: [],
    skills: [],
    template: DEFAULT_TEMPLATE,
    accent: DEFAULT_ACCENT,
  };
}

export function sampleResume(): ResumeData {
  return {
    basics: {
      name: 'Ada Lovelace',
      title: 'Senior Software Engineer',
      email: 'ada@example.com',
      phone: '+1 555 0100',
      location: 'London, UK',
      website: 'adalovelace.dev',
      linkedin: 'in/adalovelace',
      github: 'adalovelace',
      summary:
        'Backend engineer with 8 years building high-throughput distributed systems. Reduced p99 latency 60% across payments infra; shipped a real-time ledger serving 40M requests/day.',
    },
    experience: [
      {
        id: uid(),
        company: 'Analytical Engines Inc.',
        role: 'Senior Software Engineer',
        location: 'London, UK',
        start: '2022-03',
        end: '',
        current: true,
        bullets: [
          'Led migration of the billing pipeline to event-sourced architecture, cutting reconciliation errors 92%.',
          'Mentored 4 engineers; introduced trunk-based development and cut release cycle from 2 weeks to daily.',
          'Owned observability stack (OpenTelemetry + Grafana) reducing MTTR from 45m to 8m.',
        ],
      },
      {
        id: uid(),
        company: 'Difference Systems',
        role: 'Software Engineer',
        location: 'Remote',
        start: '2019-06',
        end: '2022-02',
        current: false,
        bullets: [
          'Built a Rust service handling 40M req/day at p99 < 20ms.',
          'Cut cloud spend 35% by right-sizing autoscaling policies and caching hot paths.',
        ],
      },
    ],
    education: [
      {
        id: uid(),
        school: 'University of London',
        degree: 'B.Sc.',
        field: 'Mathematics & Computer Science',
        location: 'London, UK',
        start: '2011',
        end: '2015',
        note: 'First Class Honours',
      },
    ],
    projects: [
      {
        id: uid(),
        name: 'openledger',
        link: 'github.com/adalovelace/openledger',
        description: 'Open-source double-entry accounting engine.',
        bullets: ['4.2k stars', 'Used by 3 fintech startups in production'],
      },
    ],
    skills: [
      { id: uid(), category: 'Languages', items: 'Rust, TypeScript, Python, Go, SQL' },
      { id: uid(), category: 'Infra', items: 'Kubernetes, Postgres, Kafka, Terraform, AWS' },
      { id: uid(), category: 'Practices', items: 'TDD, DDD, observability, on-call leadership' },
    ],
    template: DEFAULT_TEMPLATE,
    accent: DEFAULT_ACCENT,
  };
}

// --- section helpers (pure, immutable) ---

export type SectionKey = 'experience' | 'education' | 'projects' | 'skills';
export type SectionItem<K extends SectionKey> = ResumeData[K][number];
export type BulletSectionKey = 'experience' | 'projects';

export function blankExperience(): ExperienceItem {
  return {
    id: uid(),
    company: '',
    role: '',
    location: '',
    start: '',
    end: '',
    current: false,
    bullets: [''],
  };
}

export function blankEducation(): EducationItem {
  return { id: uid(), school: '', degree: '', field: '', location: '', start: '', end: '', note: '' };
}

export function blankProject(): ProjectItem {
  return { id: uid(), name: '', link: '', description: '', bullets: [''] };
}

export function blankSkill(): SkillGroup {
  return { id: uid(), category: '', items: '' };
}

const BLANK: { readonly [K in SectionKey]: () => SectionItem<K> } = {
  experience: blankExperience,
  education: blankEducation,
  projects: blankProject,
  skills: blankSkill,
};

/** A new empty entry for the given section. */
export function blankItem<K extends SectionKey>(key: K): SectionItem<K> {
  return BLANK[key]();
}

function sectionOf<K extends SectionKey>(r: ResumeData, key: K): readonly SectionItem<K>[] {
  return r[key] as readonly SectionItem<K>[];
}

function withSection<K extends SectionKey>(r: ResumeData, key: K, list: SectionItem<K>[]): ResumeData {
  return { ...r, [key]: list };
}

export function setBasic(r: ResumeData, field: keyof ResumeBasics, value: string): ResumeData {
  return { ...r, basics: { ...r.basics, [field]: value } };
}

export function setTemplate(r: ResumeData, template: TemplateId): ResumeData {
  return { ...r, template };
}

export function setAccent(r: ResumeData, accent: string): ResumeData {
  return { ...r, accent };
}

/** Append an entry (a blank one by default) to a section. */
export function addItem<K extends SectionKey>(
  r: ResumeData,
  key: K,
  item: SectionItem<K> = blankItem(key),
): ResumeData {
  return withSection(r, key, [...sectionOf(r, key), item]);
}

export function removeItem<K extends SectionKey>(r: ResumeData, key: K, id: string): ResumeData {
  return withSection(
    r,
    key,
    sectionOf(r, key).filter((x) => x.id !== id),
  );
}

/** Move an entry one step up (-1) or down (1). Out-of-range moves return the input unchanged. */
export function moveItem<K extends SectionKey>(r: ResumeData, key: K, id: string, dir: -1 | 1): ResumeData {
  const list = [...sectionOf(r, key)];
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  const a = list[i];
  const b = list[j];
  if (i < 0 || !a || !b) return r;
  list[i] = b;
  list[j] = a;
  return withSection(r, key, list);
}

export function updateItem<K extends SectionKey>(
  r: ResumeData,
  key: K,
  id: string,
  changes: Partial<SectionItem<K>>,
): ResumeData {
  return withSection(
    r,
    key,
    sectionOf(r, key).map((x) => (x.id === id ? { ...x, ...changes } : x)),
  );
}

function updateBullets<K extends BulletSectionKey>(
  r: ResumeData,
  key: K,
  id: string,
  fn: (bullets: string[]) => string[],
): ResumeData {
  return withSection(
    r,
    key,
    sectionOf(r, key).map((x) => (x.id === id ? { ...x, bullets: fn([...x.bullets]) } : x)),
  );
}

export function setBullet<K extends BulletSectionKey>(
  r: ResumeData,
  key: K,
  id: string,
  index: number,
  value: string,
): ResumeData {
  return updateBullets(r, key, id, (bullets) => {
    if (index < 0 || index >= bullets.length) return bullets;
    bullets[index] = value;
    return bullets;
  });
}

export function addBullet<K extends BulletSectionKey>(r: ResumeData, key: K, id: string): ResumeData {
  return updateBullets(r, key, id, (bullets) => [...bullets, '']);
}

export function removeBullet<K extends BulletSectionKey>(
  r: ResumeData,
  key: K,
  id: string,
  index: number,
): ResumeData {
  return updateBullets(r, key, id, (bullets) => bullets.filter((_, i) => i !== index));
}

/** True when the resume has any content worth previewing. */
export function hasContent(r: ResumeData): boolean {
  return Boolean(
    r.basics.name ||
      r.basics.summary ||
      r.experience.length ||
      r.education.length ||
      r.projects.length ||
      r.skills.length,
  );
}

// --- pure text and analysis helpers ---

const STOP = new Set([
  'the',
  'and',
  'for',
  'with',
  'you',
  'your',
  'our',
  'are',
  'will',
  'have',
  'has',
  'this',
  'that',
  'from',
  'they',
  'their',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'as',
  'at',
  'by',
  'be',
  'is',
  'it',
  'or',
  'we',
  'us',
  'able',
  'who',
  'can',
  'all',
  'any',
  'work',
  'team',
  'role',
  'job',
  'years',
  'year',
  'experience',
  'skills',
  'ability',
  'strong',
  'good',
  'plus',
  'etc',
  'including',
  'across',
  'within',
  'using',
  'about',
]);

/** Tokenise to lowercase alphanumeric words (length >= 3) with stopwords removed. Pure. */
export function keywords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? [])
    .map((w) => w.replace(/^[.]+|[.]+$/g, ''))
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

/** Flatten all user-entered resume text into one searchable string. Pure. */
export function resumeText(r: ResumeData): string {
  const parts: string[] = [r.basics.summary, r.basics.title];
  for (const e of r.experience) parts.push(e.role, e.company, ...e.bullets);
  for (const p of r.projects) parts.push(p.name, p.description, ...p.bullets);
  for (const s of r.skills) parts.push(s.category, s.items);
  for (const ed of r.education) parts.push(ed.degree, ed.field, ed.school);
  return parts.join(' ');
}

export interface KeywordGap {
  matched: string[];
  missing: string[];
  /** 0 to 100 */
  score: number;
}

/** Compare a job description's keywords against the resume. Pure. */
export function keywordGap(resume: ResumeData, jobDescription: string): KeywordGap {
  const jd = Array.from(new Set(keywords(jobDescription)));
  if (jd.length === 0) return { matched: [], missing: [], score: 0 };
  const have = new Set(keywords(resumeText(resume)));
  const matched: string[] = [];
  const missing: string[] = [];
  for (const k of jd) (have.has(k) ? matched : missing).push(k);
  const score = Math.round((matched.length / jd.length) * 100);
  return { matched, missing, score };
}

/** Rough word count used for the length meter. Pure. */
export function wordCount(r: ResumeData): number {
  return resumeText(r).split(/\s+/).filter(Boolean).length;
}
