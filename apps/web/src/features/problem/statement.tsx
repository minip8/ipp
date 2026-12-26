'use client';
import { type ProblemDetail, tyName } from '@ipp/contracts';
import { ClockIcon, CpuIcon, EyeIcon, EyeOffIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CategoryBadge, CompanyBadge, DifficultyBadge } from '@/components/domain';
import { Markdown } from '@/components/markdown';
import { loadShowCompanies, reportedCompanies } from '@/features/new/logic';
import { describeTest } from '@/features/pad/tests-format';
import { formatMs, humanize, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

function Signature({ problem }: { problem: ProblemDetail }) {
  // With a harness the statement gives the interface; this signature is a class the candidate never writes.
  if (problem.hasHarness) return null;
  const sig = problem.signature;
  return (
    <div className="rounded-md border border-border bg-surface-2 px-3 py-2.5 font-mono text-xs leading-relaxed">
      <p className="text-fg-subtle">
        {sig.kind === 'design' ? 'Implement the class' : 'Implement'}
      </p>
      <p className="mt-0.5 text-fg">
        <span className="text-accent-text">class</span> {sig.className}
        {sig.kind === 'design' && (
          <span className="text-fg-muted">
            ({sig.ctorParams.map((p) => `${p.name}: ${tyName(p.type)}`).join(', ')})
          </span>
        )}
      </p>
      {sig.methods.map((m) => (
        <p key={m.name} className="pl-4 text-fg">
          {m.name}
          <span className="text-fg-muted">
            ({m.params.map((p) => `${p.name}: ${tyName(p.type)}`).join(', ')})
          </span>
          <span className="text-fg-subtle"> → </span>
          <span className="text-fg-muted">{tyName(m.returns)}</span>
          {m.compare !== 'exact' && (
            <span className="ml-2 font-sans text-2xs text-fg-subtle">(any order)</span>
          )}
        </p>
      ))}
    </div>
  );
}

function SampleTests({ problem }: { problem: ProblemDetail }) {
  if (problem.sampleTests.length === 0) return null;
  return (
    <section aria-labelledby="samples-heading" className="space-y-2">
      <h3
        id="samples-heading"
        className="text-2xs font-medium tracking-wider text-fg-subtle uppercase"
      >
        Sample tests
      </h3>
      {problem.sampleTests.map((t, i) => {
        const v = describeTest(problem.signature, t, t.expected, null);
        return (
          <div
            key={t.id}
            className="overflow-hidden rounded-md border border-border font-mono text-xs"
          >
            <div className="flex items-center justify-between border-b border-border bg-surface-2 px-3 py-1.5 font-sans text-xs text-fg-muted">
              <span>Sample {i + 1}</span>
            </div>
            <div className="space-y-1 px-3 py-2 leading-relaxed">
              {v.kind === 'function' ? (
                <>
                  {v.params.map((p) => (
                    <p key={p.name} className="break-all">
                      <span className="text-fg-subtle">{p.name} = </span>
                      {p.value}
                    </p>
                  ))}
                  <p className="break-all">
                    <span className="text-fg-subtle">returns </span>
                    {v.call?.expected}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-fg-muted">{v.ctor}</p>
                  {v.calls.map((c, j) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: calls are positional
                    <p key={j} className="break-all">
                      {c.label}
                      {c.expected !== null && (
                        <span className="text-fg-subtle"> → {c.expected}</span>
                      )}
                    </p>
                  ))}
                </>
              )}
              {t.explanation && <p className="pt-1 font-sans text-fg-muted">{t.explanation}</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function ProblemBadges({
  problem,
  hints = true,
  className,
}: {
  problem: ProblemDetail;
  /** Topics and companies: an interview's candidate would get a free hint from them. */
  hints?: boolean;
  className?: string;
}) {
  const [showTopics, setShowTopics] = useState(false);
  const [showCompanies, setShowCompanies] = useState(true);
  useEffect(() => setShowCompanies(loadShowCompanies()), []);
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <DifficultyBadge difficulty={problem.difficulty} />
      <CategoryBadge category={problem.category} />
      {hints &&
        showCompanies &&
        reportedCompanies(problem).map((c) => (
          <CompanyBadge key={`${c.company}/${c.round}`} tag={c} />
        ))}
      {hints && showTopics
        ? problem.tags.map((t) => (
            <span
              key={t}
              className="inline-flex h-5 items-center rounded-[4px] border border-border px-1.5 text-2xs text-fg-muted"
            >
              {humanize(t)}
            </span>
          ))
        : hints &&
          problem.tags.length > 0 && (
            <button
              type="button"
              onClick={() => setShowTopics(true)}
              title="Topics can give away the intended approach"
              className="inline-flex h-5 items-center gap-1 rounded-[4px] px-1.5 text-2xs text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <EyeIcon className="size-3" aria-hidden /> Show topics
            </button>
          )}
    </div>
  );
}

export function ProblemStatement({ problem }: { problem: ProblemDetail }) {
  return (
    <div className="space-y-5">
      <Markdown className="text-[13.5px]">{problem.statement}</Markdown>
      <Signature problem={problem} />
      <SampleTests problem={problem} />
      <dl className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3 text-xs text-fg-muted">
        <div className="flex items-center gap-1.5">
          <ClockIcon className="size-3.5" aria-hidden />
          <dt className="sr-only">Time limit</dt>
          <dd>{formatMs(problem.limits.timeMs)} per test (C++)</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <CpuIcon className="size-3.5" aria-hidden />
          <dt className="sr-only">Memory limit</dt>
          <dd>{problem.limits.memoryMb} MB</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <EyeOffIcon className="size-3.5" aria-hidden />
          <dt className="sr-only">Hidden tests</dt>
          <dd>{plural(problem.hiddenTestCount, 'hidden test')} on submit</dd>
        </div>
      </dl>
    </div>
  );
}
