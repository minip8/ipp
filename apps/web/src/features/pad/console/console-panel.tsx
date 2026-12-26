'use client';
import {
  CAPS,
  type CustomTest,
  type ProblemDetail,
  type ProblemSignature,
  type Ty,
  tyName,
} from '@ipp/contracts';
import {
  CopyPlusIcon,
  FlaskConicalIcon,
  HistoryIcon,
  PlayIcon,
  PlusIcon,
  SquareTerminalIcon,
  TextCursorInputIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RunVerdictIcon } from '@/components/domain';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatTimeOfDay } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MODE_LABEL, runHeadline } from '@/lib/verdict';
import { usePad } from '../session';
import {
  compileDraft,
  cutToBytes,
  type DraftTest,
  draftFromSample,
  emptyDraft,
  exampleOf,
} from './custom-tests';
import { loadDrafts, loadStdin, saveDrafts, saveStdin } from './kept';
import { NoRunsYet, RunProgressView, RunResult } from './run-result';

type ConsoleTab = 'result' | 'custom' | 'stdin';

/** `problem`: the one on now, in a room, whose problems each have their own tests. */
export function useConsoleState(padId: string, problem: string | null) {
  const [tab, setTab] = useState<ConsoleTab>('result');
  const [stdin, setStdinState] = useState('');
  const [drafts, setDraftsState] = useState<DraftTest[]>([]);
  useEffect(() => {
    setDraftsState(loadDrafts(padId, problem));
  }, [padId, problem]);
  useEffect(() => setStdinState(loadStdin(padId)), [padId]);
  const setStdin = useCallback(
    (next: string) => {
      setStdinState(next);
      saveStdin(padId, next);
    },
    [padId],
  );
  const setDrafts = useCallback(
    (next: DraftTest[]) => {
      setDraftsState(next);
      saveDrafts(padId, problem, next);
    },
    [padId, problem],
  );
  return { tab, setTab, stdin, setStdin, drafts, setDrafts };
}
type ConsoleState = ReturnType<typeof useConsoleState>;

export function compileAll(sig: ProblemSignature, drafts: DraftTest[]) {
  const results = drafts.map((d) => compileDraft(sig, d));
  return {
    tests: results.map((r) => r.test).filter((t): t is CustomTest => t !== null),
    results,
  };
}

function JsonField({
  id,
  label,
  type,
  optional = false,
  value,
  onChange,
  onLeave,
  error,
  disabled,
}: {
  id: string;
  label: string;
  type: Ty;
  optional?: boolean;
  value: string;
  onChange: (v: string) => void;
  onLeave: () => void;
  error: string | undefined;
  disabled: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-2">
        <label
          htmlFor={id}
          className="w-28 shrink-0 truncate font-mono text-xs text-fg-muted"
          title={`${label}: ${tyName(type)}`}
        >
          {label} <span className="text-2xs text-fg-subtle">{tyName(type)}</span>
        </label>
        <input
          id={id}
          value={value}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onLeave}
          placeholder={optional ? 'optional' : `e.g. ${exampleOf(type)}`}
          className={cn(
            fieldClass,
            'h-7 min-w-0 flex-1 px-2 font-mono text-xs max-lg:h-10 max-lg:text-base',
          )}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-bad-text">
          {error}
        </p>
      )}
    </div>
  );
}

const replaceAt = (list: string[], at: number, value: string) => {
  const next = [...list];
  while (next.length < at) next.push('');
  next[at] = value;
  return next;
};

function CustomTestsTab({
  cs,
  onRun,
  problem,
}: {
  cs: ConsoleState;
  onRun: () => void;
  problem: ProblemDetail;
}) {
  const { readOnly, busyMode } = usePad();
  const sig = problem.signature;
  const { drafts, setDrafts } = cs;
  const compiled = useMemo(() => compileAll(sig, drafts), [sig, drafts]);
  const update = (i: number, d: DraftTest) => setDrafts(drafts.map((x, j) => (j === i ? d : x)));
  const full = drafts.length >= CAPS.customTests;
  // By field id. A field is not wrong before the user has been in it, or has tried to run.
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const check = (ids: string[]) => setChecked((was) => new Set([...was, ...ids]));
  /** The calls of a test have moved up, or take other arguments. */
  const uncheck = (d: DraftTest) =>
    setChecked((was) => new Set([...was].filter((id) => !id.startsWith(`${d.id}-`))));
  const run = () => {
    const wrong = drafts.flatMap((d, i) =>
      (compiled.results[i]?.errors ?? []).map((e) => `${d.id}-${e.path}`),
    );
    if (wrong.length === 0) return onRun();
    check(wrong);
    document.getElementById(wrong[0] ?? '')?.focus();
  };

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-56 flex-1 text-sm text-fg-muted">
          Run your class on your own inputs. With an expected result, the test passes or fails.
        </p>
        <Button
          size="sm"
          variant="ghost"
          disabled={full || readOnly}
          onClick={() => setDrafts([...drafts, emptyDraft(sig)])}
        >
          <PlusIcon /> Add test
        </Button>
        {problem.sampleTests.length > 0 && (
          <Menu>
            <MenuTrigger asChild>
              <Button size="sm" variant="ghost" disabled={full || readOnly}>
                <CopyPlusIcon /> From sample
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuLabel>Start from</MenuLabel>
              {problem.sampleTests.map((t, i) => (
                <MenuItem
                  key={t.id}
                  onSelect={() => setDrafts([...drafts, draftFromSample(sig, t)])}
                >
                  Sample {i + 1}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        )}
        <Button
          size="sm"
          variant="primary"
          aria-disabled={busyMode !== null}
          disabled={drafts.length === 0 || readOnly}
          onClick={run}
        >
          <FlaskConicalIcon /> Run custom tests
        </Button>
      </div>

      {drafts.length === 0 && (
        <div className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-fg-muted">
          No custom tests yet. Add one, or copy a sample and change it to probe an edge case.
        </div>
      )}

      <ol className="space-y-3">
        {drafts.map((d, i) => {
          const errs = compiled.results[i]?.errors ?? [];
          const field = (path: string) => {
            const id = `${d.id}-${path}`;
            return {
              id,
              disabled: readOnly,
              error: checked.has(id) ? errs.find((e) => e.path === path)?.message : undefined,
              onLeave: () => check([id]),
            };
          };
          const general = errs.filter((e) => !e.path.includes('-'));
          const editCall = (ci: number, patch: Partial<DraftTest['calls'][number]>) =>
            update(i, {
              ...d,
              calls: d.calls.map((x, k) => (k === ci ? { ...x, ...patch } : x)),
            });
          return (
            <li key={d.id} className="rounded-md border border-border">
              <div className="flex h-8 items-center justify-between border-b border-border bg-surface-2 px-3">
                <span className="text-xs font-medium">Custom {i + 1}</span>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Remove custom test ${i + 1}`}
                  disabled={readOnly}
                  onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                >
                  <Trash2Icon />
                </Button>
              </div>
              <div className="space-y-2 p-3">
                {sig.kind === 'design' &&
                  sig.ctorParams.map((p, pi) => (
                    <JsonField
                      key={p.name}
                      {...field(`ctor-${pi}`)}
                      label={p.name}
                      type={p.type}
                      value={d.ctorArgs[pi] ?? ''}
                      onChange={(v) => update(i, { ...d, ctorArgs: replaceAt(d.ctorArgs, pi, v) })}
                    />
                  ))}
                {d.calls.map((c, ci) => {
                  const m = sig.methods.find((x) => x.name === c.method);
                  return (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: calls are positional within a test
                      key={`${d.id}-${ci}`}
                      className={cn(sig.kind === 'design' && 'rounded-md border border-border p-2')}
                    >
                      {sig.kind === 'design' && (
                        <div className="mb-2 flex items-center gap-2">
                          <span className="text-2xs text-fg-subtle tabular">{ci + 1}.</span>
                          <select
                            aria-label={`Method for call ${ci + 1}`}
                            value={c.method}
                            disabled={readOnly}
                            onChange={(e) => {
                              const nm = sig.methods.find((x) => x.name === e.target.value);
                              uncheck(d);
                              editCall(ci, {
                                method: e.target.value,
                                args: (nm?.params ?? []).map(() => ''),
                                expected: undefined,
                              });
                            }}
                            className={cn(
                              fieldClass,
                              'h-7 w-auto min-w-0 px-2 font-mono text-xs max-lg:h-10 max-lg:text-base',
                            )}
                          >
                            {sig.methods.map((mm) => (
                              <option key={mm.name} value={mm.name}>
                                {mm.name}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="ml-auto"
                            aria-label={`Remove call ${ci + 1}`}
                            disabled={d.calls.length <= 1 || readOnly}
                            onClick={() => {
                              uncheck(d);
                              update(i, { ...d, calls: d.calls.filter((_, k) => k !== ci) });
                            }}
                          >
                            <Trash2Icon />
                          </Button>
                        </div>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {(m?.params ?? []).map((p, ai) => (
                          <JsonField
                            key={p.name}
                            {...field(`${ci}-${ai}`)}
                            label={p.name}
                            type={p.type}
                            value={c.args[ai] ?? ''}
                            onChange={(v) => editCall(ci, { args: replaceAt(c.args, ai, v) })}
                          />
                        ))}
                        {m && m.params.length === 0 && (
                          <span className="text-xs text-fg-subtle">No arguments</span>
                        )}
                        {m && m.returns !== 'void' && (
                          <JsonField
                            {...field(`${ci}-expected`)}
                            label="Expected"
                            type={m.returns}
                            optional
                            value={c.expected ?? ''}
                            onChange={(expected) => editCall(ci, { expected })}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
                {sig.kind === 'design' && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={readOnly}
                    onClick={() => {
                      const m0 = sig.methods[0];
                      if (m0)
                        update(i, {
                          ...d,
                          calls: [...d.calls, { method: m0.name, args: m0.params.map(() => '') }],
                        });
                    }}
                  >
                    <PlusIcon /> Add call
                  </Button>
                )}
                {general.map((e) => (
                  <p key={e.path} className="text-xs text-bad-text">
                    {e.message}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {full && (
        <p className="text-xs text-fg-muted">You can have up to {CAPS.customTests} custom tests.</p>
      )}
    </div>
  );
}

function RunHistory({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const { state } = usePad();
  const runs = [...state.runs].reverse();
  if (runs.length < 2) return null;
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button size="xs" variant="ghost" aria-label="Earlier runs">
          <HistoryIcon /> {runs.length} runs
        </Button>
      </MenuTrigger>
      <MenuContent align="end" className="max-h-80 w-72 overflow-y-auto">
        <MenuLabel>Runs in this interview</MenuLabel>
        {runs.map((r, i) => {
          const h = runHeadline(r);
          const selected = value ? value === r.id : i === 0;
          return (
            <MenuItem
              key={r.id}
              onSelect={() => onChange(i === 0 ? null : r.id)}
              className={cn(selected && 'bg-surface-3')}
            >
              {r.verdict ? <RunVerdictIcon verdict={r.verdict} /> : <PlayIcon />}
              <span className="min-w-0 flex-1 truncate">
                {MODE_LABEL[r.mode]} · {h.label}
              </span>
              <span className="text-xs text-fg-subtle tabular">{formatTimeOfDay(r.createdAt)}</span>
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}

/** Why the last run was refused, until the next one or until it may be tried again. */
function Refusal() {
  const { refusal, dismissRefusal } = usePad();
  useEffect(() => {
    if (!refusal?.retryAfter) return;
    const t = setTimeout(dismissRefusal, refusal.retryAfter * 1000);
    return () => clearTimeout(t);
  }, [refusal, dismissRefusal]);
  if (!refusal) return null;
  return (
    <div
      className="flex shrink-0 items-start gap-2 border-b border-border bg-warn-soft px-4 py-2 text-sm"
      role="alert"
      data-testid="run-refused"
    >
      <p className="min-w-0 flex-1">
        <span className="font-medium">{refusal.title}.</span>{' '}
        <span className="text-fg-muted">{refusal.description}</span>
      </p>
      <Button size="icon-xs" variant="ghost" aria-label="Dismiss" onClick={dismissRefusal}>
        <XIcon />
      </Button>
    </div>
  );
}

function StdinTab({ cs }: { cs: ConsoleState }) {
  const { readOnly } = usePad();
  const [cut, setCut] = useState(false);
  return (
    <>
      <label htmlFor="stdin" className="px-4 pt-3 text-sm text-fg-muted">
        Standard input for <strong className="font-medium text-fg">Run</strong>. Tests ignore it.
      </label>
      <textarea
        id="stdin"
        value={cs.stdin}
        readOnly={readOnly}
        onChange={(e) => {
          const kept = cutToBytes(e.target.value, CAPS.stdinBytes);
          setCut(kept !== e.target.value);
          cs.setStdin(kept);
        }}
        spellCheck={false}
        placeholder={'5\n1 2 3 4 5'}
        className={cn(
          fieldClass,
          'm-4 mt-2 min-h-0 w-auto flex-1 resize-none py-2 font-mono text-xs max-lg:text-base',
        )}
      />
      {cut && (
        <p role="alert" className="-mt-2 px-4 pb-3 text-xs text-warn-text">
          Only the first {CAPS.stdinBytes / 1024} KB fit. The rest was cut off.
        </p>
      )}
    </>
  );
}

export function ConsolePanel({
  cs,
  onOpen,
  onRunCustom,
  onJump,
}: {
  cs: ConsoleState;
  /** The panel may be collapsed to its row of tabs. */
  onOpen: () => void;
  onRunCustom: () => void;
  onJump: (line: number, col: number | null) => void;
}) {
  const { state, running, selectedRunId, selectRun, runInputs } = usePad();
  const latest = state.runs.at(-1);
  const shown = (selectedRunId && state.runs.find((r) => r.id === selectedRunId)) || latest;
  const isLive = shown && shown.status !== 'finished';
  const problem = state.problem;
  const tab = !problem && cs.tab === 'custom' ? 'result' : cs.tab;

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        cs.setTab(v as ConsoleTab);
        onOpen();
      }}
      className="flex h-full flex-col bg-surface"
    >
      <div className="flex h-9 shrink-0 items-stretch border-b border-border pr-2 pl-2 max-lg:h-10">
        <TabsList
          aria-label="Console"
          onClick={onOpen}
          className="max-lg:min-w-0 max-lg:overflow-x-auto max-lg:[scrollbar-width:none] max-lg:[&>button]:shrink-0"
        >
          <TabsTrigger value="result">
            <SquareTerminalIcon /> Result
            {running && (
              <span className="size-1.5 animate-pulse rounded-full bg-accent">
                <span className="sr-only">(running)</span>
              </span>
            )}
          </TabsTrigger>
          {problem && (
            <TabsTrigger value="custom">
              <FlaskConicalIcon /> Custom tests
              {cs.drafts.length > 0 && (
                <span className="rounded-full bg-surface-3 px-1.5 text-2xs text-fg-muted tabular">
                  {cs.drafts.length}
                </span>
              )}
            </TabsTrigger>
          )}
          <TabsTrigger value="stdin">
            <TextCursorInputIcon /> Input
            {cs.stdin && (
              <span className="size-1.5 rounded-full bg-fg-subtle">
                <span className="sr-only">(has input)</span>
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <div className="ml-auto flex shrink-0 items-center">
          {tab === 'result' && (
            <RunHistory
              value={selectedRunId}
              onChange={(id) => {
                selectRun(id);
                onOpen();
              }}
            />
          )}
        </div>
      </div>
      <Refusal />
      <TabsContent
        value="result"
        className="stable-gutter min-h-0 flex-1 overflow-y-auto focus-visible:outline-none"
      >
        {!shown ? (
          <NoRunsYet blank={!problem} />
        ) : (
          <div className="p-4">
            {isLive ? (
              <RunProgressView key={shown.id} run={shown} />
            ) : (
              <RunResult run={shown} onJump={onJump} customInputs={runInputs.get(shown.id)} />
            )}
          </div>
        )}
      </TabsContent>
      {problem && (
        <TabsContent
          value="custom"
          className="stable-gutter min-h-0 flex-1 overflow-y-auto focus-visible:outline-none"
        >
          <CustomTestsTab cs={cs} onRun={onRunCustom} problem={problem} />
        </TabsContent>
      )}
      <TabsContent
        value="stdin"
        className="flex min-h-0 flex-1 flex-col focus-visible:outline-none"
      >
        <StdinTab cs={cs} />
      </TabsContent>
    </Tabs>
  );
}
