import type { CSSProperties } from 'react';
import { hasContent, type ResumeBasics, type ResumeData } from '@/lib/resume/resume';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2022-03" becomes "Mar 2022". Anything else is shown as typed. */
export function formatResumeDate(s: string): string {
  if (!s) return '';
  const m = /^(\d{4})-(\d{2})$/.exec(s);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${month} ${m[1]}` : s;
}

export function formatDateRange(start: string, end: string, current: boolean): string {
  const s = formatResumeDate(start);
  const e = current ? 'Present' : formatResumeDate(end);
  return [s, e].filter(Boolean).join(' – ');
}

const CONTACT_KEYS: readonly (keyof ResumeBasics)[] = [
  'email',
  'phone',
  'location',
  'website',
  'linkedin',
  'github',
];

interface ResumePreviewProps {
  readonly data: ResumeData;
}

/** The live, ATS-clean resume sheet. Plain text in reading order, real headings and lists. */
export function ResumePreview({ data }: ResumePreviewProps) {
  const { basics, experience, education, projects, skills, template, accent } = data;

  if (!hasContent(data)) {
    return (
      <p className="px-4 py-16 text-center text-sm text-muted-foreground">
        Start filling in the form. Your resume appears here as you type.
      </p>
    );
  }

  const contacts = CONTACT_KEYS.map((k) => basics[k]).filter(Boolean);
  const style = { '--sheet-accent': accent } as CSSProperties;

  return (
    <article className={`resume-sheet resume-sheet--${template}`} style={style} aria-label="Resume">
      <header className="r-masthead">
        <h2 className="r-name">{basics.name || 'Your Name'}</h2>
        {basics.title && <p className="r-title">{basics.title}</p>}
        {contacts.length > 0 && (
          <p className="r-contact">
            {contacts.map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: contact values can repeat and never reorder
              <span key={i}>
                {c}
                {i < contacts.length - 1 && (
                  <span className="r-sep" aria-hidden="true">
                    {' '}
                    •
                  </span>
                )}
              </span>
            ))}
          </p>
        )}
      </header>

      {basics.summary && <p className="r-summary">{basics.summary}</p>}

      {experience.length > 0 && (
        <section className="r-section">
          <h3 className="r-section-title">Experience</h3>
          {experience.map((e) => {
            const bullets = e.bullets.filter(Boolean);
            const dates = formatDateRange(e.start, e.end, e.current);
            return (
              <div className="r-item" key={e.id}>
                <div className="r-item-head">
                  <div>
                    <span className="r-item-title">{e.role || 'Role'}</span>
                    {e.company && <span className="r-item-sub">, {e.company}</span>}
                    {e.location && <span> — {e.location}</span>}
                  </div>
                  {dates && <span className="r-item-dates">{dates}</span>}
                </div>
                {bullets.length > 0 && (
                  <ul className="r-bullets">
                    {bullets.map((b, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: bullets are plain strings without ids
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {projects.length > 0 && (
        <section className="r-section">
          <h3 className="r-section-title">Projects</h3>
          {projects.map((p) => {
            const bullets = p.bullets.filter(Boolean);
            return (
              <div className="r-item" key={p.id}>
                <div className="r-item-head">
                  <div>
                    <span className="r-item-title">{p.name || 'Project'}</span>
                    {p.link && <span className="r-item-sub"> — {p.link}</span>}
                  </div>
                </div>
                {p.description && <p>{p.description}</p>}
                {bullets.length > 0 && (
                  <ul className="r-bullets">
                    {bullets.map((b, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: bullets are plain strings without ids
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {education.length > 0 && (
        <section className="r-section">
          <h3 className="r-section-title">Education</h3>
          {education.map((ed) => {
            const dates = formatDateRange(ed.start, ed.end, false);
            return (
              <div className="r-item" key={ed.id}>
                <div className="r-item-head">
                  <div>
                    <span className="r-item-title">
                      {[ed.degree, ed.field].filter(Boolean).join(', ') || 'Degree'}
                    </span>
                    {ed.school && <span className="r-item-sub"> — {ed.school}</span>}
                    {ed.location && <span>, {ed.location}</span>}
                  </div>
                  {dates && <span className="r-item-dates">{dates}</span>}
                </div>
                {ed.note && <p>{ed.note}</p>}
              </div>
            );
          })}
        </section>
      )}

      {skills.length > 0 && (
        <section className="r-section">
          <h3 className="r-section-title">Skills</h3>
          <div className="r-skills">
            {skills.map((s) => (
              <p className="r-skill-row" key={s.id}>
                <b>{s.category || 'Category'}</b>
                <span>{s.items}</span>
              </p>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
