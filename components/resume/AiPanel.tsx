'use client';

import { useId, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { keywordGap, type ResumeData } from '@/lib/resume/resume';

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
  const gap = useMemo(
    () => (jobDescription.trim() ? keywordGap(data, jobDescription) : null),
    [data, jobDescription],
  );

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader>
          <h2 id={headingId} className="text-lg font-semibold">
            Job-match check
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
        </CardContent>
      </Card>
    </section>
  );
}
