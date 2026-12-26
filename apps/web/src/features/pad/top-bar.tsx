'use client';
import { isExtendable, type Pad, PRACTICE_EXTEND_MIN, padTrack } from '@ipp/contracts';
import {
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  FileBarChartIcon,
  FlagIcon,
  HourglassIcon,
  KeyboardIcon,
  MoreVerticalIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  Settings2Icon,
  UserPlusIcon,
  WifiOffIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DifficultyBadge, RoundBadge } from '@/components/domain';
import { LogoMark } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Tooltip } from '@/components/ui/tooltip';
import { soloDetail, soloHome } from '@/features/problem/logic';
import { hostOf } from '@/features/room/logic';
import { RenameRoomDialog } from '@/features/room/rename-dialog';
import { formatTimeOfDay } from '@/lib/format';
import { serverNow } from '@/lib/server-clock';
import { useSessionEnded } from '@/lib/session';
import { storage } from '@/lib/storage';
import { interviewsHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { cn } from '@/lib/utils';
import { AssessmentChip } from './assessment-chip';
import { SharePopover } from './dialogs';
import { People } from './people';
import { usePad, useSaveState } from './session';
import { type SidePanelToggle, SidePanelToggles } from './side-panels';
import { StageChip, useStage } from './stage';
import { padNow, timerView } from './timer';

export function endLabel(state: Parameters<typeof soloDetail>[0], hasNext: boolean | undefined) {
  if (hasNext) return 'End stage';
  return soloDetail(state) ? 'Finish' : 'End interview';
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function Timer() {
  const { state, isHost, changeClock, extendPad, assessment } = usePad();
  const now = useNow();
  const [hidden, setHidden] = useState(false);
  useEffect(() => setHidden(storage.get('ipp:timer-hidden', false)), []);
  const { pad } = state;
  const ended = pad.status === 'ended';
  const clock = timerView(pad, state.round ? padNow(state.round, now) : now);
  const { over, warn } = clock;
  const waiting = !ended && Boolean(pad.clockWaiting);
  const label = ended ? 'Ended' : clock.label;
  const toggle = () => {
    setHidden((h) => {
      storage.set('ipp:timer-hidden', !h);
      return !h;
    });
  };
  const extendable = state.role === 'owner' && isExtendable(pad, assessment !== null);
  const controls = (isHost && !ended) || extendable;
  const length = `${pad.durationMin} min${soloDetail(state) ? '' : ' interview'}`;
  const about = `${pad.durationMin === null ? 'No time limit' : length}, ${
    waiting ? 'starts when your candidate joins' : `started ${formatTimeOfDay(pad.startedAt)}`
  }.`;
  const spoken = waiting
    ? `Clock: ${label}, starts when your candidate joins`
    : `Time ${clock.elapsed ? 'elapsed' : over ? 'over' : 'left'}: ${label}`;
  const button = (
    <button
      type="button"
      onClick={controls ? undefined : toggle}
      data-testid="timer"
      aria-label={controls ? `${spoken}. Change the clock` : hidden ? 'Show timer' : spoken}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-md px-2 font-mono text-sm tabular transition-colors hover:bg-surface-3 max-lg:h-9',
        over ? 'bg-bad-soft text-bad-text' : warn ? 'bg-warn-soft text-warn-text' : 'text-fg-muted',
      )}
    >
      {waiting ? (
        <HourglassIcon className="size-3.5" aria-hidden />
      ) : (
        <ClockIcon className="size-3.5" aria-hidden />
      )}
      {!hidden && <span className={cn(waiting && 'opacity-60')}>{label}</span>}
      {!hidden && over && !ended && <span className="font-sans text-2xs font-medium">over</span>}
    </button>
  );
  if (!controls)
    return (
      <Tooltip label={`${about} Click to ${hidden ? 'show' : 'hide'} the timer.`}>{button}</Tooltip>
    );
  return (
    <Menu>
      <Tooltip label={about}>
        <MenuTrigger asChild>{button}</MenuTrigger>
      </Tooltip>
      <MenuContent align="end" className="w-56">
        {extendable && (
          <MenuItem onSelect={() => void extendPad()}>
            <PlusIcon /> {PRACTICE_EXTEND_MIN} more minutes
          </MenuItem>
        )}
        {isHost &&
          pad.durationMin !== null &&
          ([5, 15] as const).map((minutes) => (
            <MenuItem
              key={minutes}
              onSelect={() => void changeClock({ action: 'extend', minutes })}
            >
              <PlusIcon /> {minutes} more minutes
            </MenuItem>
          ))}
        {isHost && (
          <MenuItem onSelect={() => void changeClock({ action: 'restart' })}>
            {waiting ? <PlayIcon /> : <RotateCcwIcon />}{' '}
            {waiting ? 'Start the clock now' : 'Restart the clock'}
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem onSelect={toggle}>
          {hidden ? <EyeIcon /> : <EyeOffIcon />} {hidden ? 'Show the time' : 'Hide the time'}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function Connection() {
  const { state, socketStatus, collabStatus, socketRetryInMs, reconnect } = usePad();
  const quant = state.pad.format === 'quant';
  const unsaved = useSaveState() === 'unsaved';
  const signedOut = useSessionEnded();
  const editorDown = collabStatus === 'disconnected';
  const denied = socketStatus === 'offline' || collabStatus === 'denied';
  if (socketStatus === 'open' && collabStatus === 'connected') {
    return (
      <Tooltip label={`Connected. ${quant ? 'Scratchpad' : 'Code'} and chat are live.`}>
        <span
          className="flex size-7 items-center justify-center"
          role="status"
          aria-label="Connected"
        >
          <span className="size-2 rounded-full bg-ok" />
        </span>
      </Tooltip>
    );
  }
  if (socketStatus === 'connecting' && collabStatus === 'connecting') {
    return (
      <span className="flex h-7 items-center gap-1.5 px-2 text-xs text-fg-subtle" role="status">
        <span className="size-2 animate-pulse rounded-full bg-fg-subtle" /> Connecting
      </span>
    );
  }
  const what =
    denied && signedOut
      ? `You have been signed out.${unsaved ? ' Your last edits are saved once you sign in again.' : ''}`
      : denied
        ? `You no longer have access to this pad.${unsaved ? ' Your last edits are not saved: copy them before you leave.' : ''}`
        : editorDown && socketStatus === 'open'
          ? `The ${quant ? 'scratchpad' : 'editor'} is reconnecting. Keep typing; your changes sync when it is back.`
          : socketStatus !== 'open' && !editorDown
            ? quant
              ? 'The chat and the questions are reconnecting.'
              : 'Chat and run results are reconnecting.'
            : 'Reconnecting. Keep typing; your changes sync when the connection is back.';
  return (
    <Tooltip
      label={`${what}${socketRetryInMs ? ` Next try in ${Math.ceil(socketRetryInMs / 1000)} s.` : ''}`}
    >
      <button
        type="button"
        onClick={reconnect}
        aria-live="polite"
        className={cn(
          'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium max-lg:h-9',
          denied ? 'bg-bad-soft text-bad-text' : 'bg-warn-soft text-warn-text',
        )}
      >
        <WifiOffIcon className="size-3.5" aria-hidden />
        {denied
          ? signedOut
            ? 'Signed out'
            : 'Disconnected'
          : unsaved
            ? 'Not saved: reconnecting…'
            : 'Reconnecting…'}
        {!denied && (
          <span className="font-normal underline-offset-2 hover:underline max-lg:sr-only">
            Try again now
          </span>
        )}
      </button>
    </Tooltip>
  );
}

type TopBarProps = {
  onSettings?: () => void;
  onShortcuts?: () => void;
  onEnd: () => void;
  onShare?: () => void;
  panels?: SidePanelToggle[];
  /** The phone layout: what does not fit in 360 px goes into a menu. */
  compact?: boolean;
};

/**
 * The way back: the Interviews tab of the pad's own track (a quant pad's is Quant's). A stage's
 * pad goes back to its interview's page; the pad of a one-stage interview to the Interviews tab
 * the user is in (the pad does not say which track its interview was built in). A solo pad goes
 * back to its problem.
 */
function Home({ className }: { className?: string }) {
  const { me, state, interview, assessment } = usePad();
  const remembered = useTrack();
  const staged = interview && interview.total > 1;
  const solo = soloDetail(state) ? soloHome({ pad: state.pad, assessment }) : null;
  const href = staged
    ? `/interviews/${interview.id}`
    : solo
      ? solo.href
      : interviewsHref(state.pad.interviewId ? remembered : padTrack(state.pad));
  const label = staged ? 'Back to the interview' : solo ? solo.label : 'Back to interviews';
  return me.guest ? (
    <span className={cn('p-1', className)}>
      <LogoMark />
    </span>
  ) : (
    <Tooltip label={label}>
      <Link
        href={href}
        className={cn('rounded-md p-1 hover:bg-surface-3', className)}
        aria-label={label}
      >
        <LogoMark />
      </Link>
    </Tooltip>
  );
}

export const heading = ({ pad, problem }: { pad: Pad; problem: { title: string } | null }) =>
  pad.kind === 'room' && pad.titled ? pad.title : (problem?.title ?? pad.title);

function CompactTopBar({ onSettings, onShortcuts, onEnd, onShare }: TopBarProps) {
  const { state, ended, isRoom, isHost, isObserver, rename } = usePad();
  const [renaming, setRenaming] = useState(false);
  const stage = useStage();
  const canShare = !ended && Boolean(state.pad.shareToken) && Boolean(onShare);
  const canEnd = !ended && state.role === 'owner';
  const canReport = ended && (!isRoom || isHost);
  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-border bg-surface pr-1 pl-2">
      <Home className="flex size-9 shrink-0 items-center justify-center" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-sm font-semibold">{heading(state)}</h1>
        {isObserver && (
          <p className="truncate text-2xs text-fg-subtle" data-testid="room-role">
            You are watching
          </p>
        )}
      </div>
      <StageChip compact />
      <AssessmentChip compact />
      <div className="flex shrink-0 items-center gap-0.5">
        <Connection />
        <People max={2} />
        <Timer />
        <Menu>
          <MenuTrigger asChild>
            <Button size="icon" variant="ghost" className="size-10" aria-label="More actions">
              <MoreVerticalIcon />
            </Button>
          </MenuTrigger>
          <MenuContent align="end" className="w-56 [&_[role=menuitem]]:h-10">
            {canShare && (
              <MenuItem onSelect={onShare}>
                <UserPlusIcon /> {isRoom ? 'Invite your candidate' : 'Invite'}
              </MenuItem>
            )}
            {isHost && (
              <MenuItem onSelect={() => setRenaming(true)}>
                <PencilIcon /> Name the room
              </MenuItem>
            )}
            {onSettings && (
              <MenuItem onSelect={onSettings}>
                <Settings2Icon /> Editor settings
              </MenuItem>
            )}
            {onShortcuts && (
              <MenuItem onSelect={onShortcuts}>
                <KeyboardIcon /> Keyboard shortcuts
              </MenuItem>
            )}
            {(canEnd || canReport) && (canShare || isHost || onSettings || onShortcuts) && (
              <MenuSeparator />
            )}
            {canEnd && (
              <MenuItem onSelect={onEnd}>
                <FlagIcon /> {endLabel(state, stage?.hasNext)}
              </MenuItem>
            )}
            {canReport && (
              <MenuItem asChild>
                <Link href={`/pads/${state.pad.id}/report`}>
                  <FileBarChartIcon /> View report
                </Link>
              </MenuItem>
            )}
          </MenuContent>
        </Menu>
      </div>
      {isHost && (
        <RenameRoomDialog
          open={renaming}
          onOpenChange={setRenaming}
          pad={state.pad}
          save={rename}
        />
      )}
    </header>
  );
}

export function TopBar(props: TopBarProps) {
  const { onSettings, onShortcuts, onEnd, panels = [], compact } = props;
  const { state, ended, isRoom, isHost, isObserver, rename } = usePad();
  const [renaming, setRenaming] = useState(false);
  const stage = useStage();
  const host = hostOf(state.members);
  if (compact) return <CompactTopBar {...props} />;
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-border bg-surface px-3">
      <Home />
      <span className="h-4 w-px bg-border" aria-hidden />
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="truncate text-sm font-semibold">{heading(state)}</h1>
        {isHost && (
          <>
            <Tooltip label="Name the room">
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Name the room"
                onClick={() => setRenaming(true)}
              >
                <PencilIcon />
              </Button>
            </Tooltip>
            <RenameRoomDialog
              open={renaming}
              onOpenChange={setRenaming}
              pad={state.pad}
              save={rename}
            />
          </>
        )}
        <StageChip />
        <AssessmentChip />
        {state.problem && <DifficultyBadge difficulty={state.problem.difficulty} />}
        {state.round && <RoundBadge round={state.round} />}
        {isRoom ? (
          <span className="truncate text-xs text-fg-subtle" data-testid="room-role">
            {isHost
              ? '· you are hosting'
              : isObserver
                ? '· you are watching'
                : host
                  ? `· interview with ${host.name}`
                  : '· interview'}
          </span>
        ) : (
          state.role === 'collaborator' && (
            <span className="text-xs text-fg-subtle">· collaborating</span>
          )
        )}
      </div>
      <div className="ml-auto flex items-center gap-1">
        <Connection />
        <People />
        <Timer />
        <span className="mx-1 h-4 w-px bg-border" aria-hidden />
        {!ended && (
          <SharePopover>
            <Button size="sm" variant="ghost">
              <UserPlusIcon /> Invite
            </Button>
          </SharePopover>
        )}
        <SidePanelToggles toggles={panels} />
        {onShortcuts && (
          <Tooltip label="Keyboard shortcuts" shortcut="Mod+/">
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onShortcuts}
              aria-label="Keyboard shortcuts"
            >
              <KeyboardIcon />
            </Button>
          </Tooltip>
        )}
        {onSettings && (
          <Tooltip label="Editor settings" shortcut="Mod+.">
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onSettings}
              aria-label="Editor settings"
            >
              <Settings2Icon />
            </Button>
          </Tooltip>
        )}
        {ended
          ? (!isRoom || isHost) && (
              <Button
                asChild
                size="sm"
                variant={stage?.hasNext ? 'secondary' : 'primary'}
                className="ml-1"
              >
                <Link href={`/pads/${state.pad.id}/report`}>View report</Link>
              </Button>
            )
          : state.role === 'owner' && (
              <Button size="sm" variant="secondary" className="ml-1" onClick={onEnd}>
                {endLabel(state, stage?.hasNext)}
              </Button>
            )}
      </div>
    </header>
  );
}
