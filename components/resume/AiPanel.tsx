'use client';

import { useId, useMemo, useState } from 'react';
import { LazyAiAssist } from '@/components/ai/LazyAiAssist';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { keywordGap, type ResumeData, resumeText } from '@/lib/resume/resume';

interface AiPanelProps {
  readonly data: ResumeData;
  readonly jobDescription: string;
  readonly onJobDescriptionChange: (text: string) => void;
}

/** Job-match check: an offline keyword gap between the resume and a pasted job description. */
export function AiPanel({ data, jobDescription, onJobDescriptionChange }: AiPanelProps) {
  const headingId = useId();
  const jdId = useId();
  const hintId = useId();
  const letterId = useId();
  const [letter, setLetter] = useState('');
  const gap = useMemo(
    () => (jobDescription.trim() ? keywordGap(data, jobDescription) : null),
    [data, jobDescription],
  );

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader>
          <h2 id={headingId} className="text-lg font-semibold">
            ATS keyword match and cover letter
          </h2>
          <CardDescription id={hintId}>
            Paste a job description. The keyword check runs at once, offline. Then use the Tailor button on
            any experience bullet to align it with this job using AI.
          </CardDescription>
        </CardHeader>
        <CardContent className="gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={jdId}>Job description</Label>
            <Textarea
              id={jdId}
              aria-describedby={hintId}
              value={jobDescription}
              onChange={(e) => onJobDescriptionChange(e.target.value)}
              placeholder="Paste the target job posting here"
              rows={6}
              className="min-h-32"
            />
          </div>

          {gap && (
            <div className="grid gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">Keyword coverage</span>
                <span className="tabular-nums" aria-hidden="true">
                  {gap.score}%
                </span>
              </div>
              <Progress
                value={gap.score}
                aria-label="Keyword coverage"
                aria-valuetext={`${gap.score}% of job keywords found in your resume`}
              />
              <p className="sr-only" aria-live="polite">
                {`Keyword coverage ${gap.score}%. ${gap.missing.length} missing, ${gap.matched.length} matched.`}
              </p>

              {gap.missing.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-sm text-muted-foreground">
                    Missing keywords. Add the ones that are true for you to your bullets:
                  </p>
                  <ul className="flex flex-wrap gap-1.5" aria-label="Missing keywords">
                    {gap.missing.slice(0, 30).map((k) => (
                      <li key={k}>
                        <Badge variant="destructive">{k}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {gap.matched.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-sm text-muted-foreground">Keywords already in your resume:</p>
                  <ul className="flex flex-wrap gap-1.5" aria-label="Matched keywords">
                    {gap.matched.slice(0, 20).map((k) => (
                      <li key={k}>
                        <Badge variant="secondary">{k}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-2 border-t pt-4">
            <Label htmlFor={letterId}>Cover letter draft</Label>
            <div className="flex flex-wrap items-center gap-2">
              <LazyAiAssist
                feature="cover-letter"
                label="Draft cover letter with AI"
                instruction={COVER_LETTER_INSTRUCTION}
                value={coverLetterInput(data, jobDescription)}
                onFill={setLetter}
                showNotice
              />
            </div>
            <Textarea
              id={letterId}
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
              placeholder="Your cover letter appears here. Edit it before you send it."
              rows={10}
            />
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

const COVER_LETTER_INSTRUCTION =
  'Write a concise, honest cover letter (180 to 250 words) for this candidate and job. ' +
  'Use only facts from the resume. Three short paragraphs. No placeholders in brackets. Plain text.';

function coverLetterInput(data: ResumeData, jobDescription: string): string {
  const resume = resumeText(data).trim();
  if (!resume) return '';
  return `Candidate: ${data.basics.name || 'the candidate'}, ${data.basics.title}\nResume:\n${resume.slice(0, 4000)}\n\nJob description:\n${jobDescription.slice(0, 3000) || '(none given: write a general letter for the headline role)'}`;
}
