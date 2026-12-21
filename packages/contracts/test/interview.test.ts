import { describe, expect, it } from 'vitest';
import {
  CreateInterviewRequest,
  INTERVIEW_PRESETS,
  type InterviewStageView,
  overallRecommendation,
  presetStages,
  presetsOf,
  type Recommendation,
  stageStatuses,
  TRACKS,
} from '../src';

describe('stageStatuses', () => {
  const pads =
    (m: Record<number, 'active' | 'ended'>) =>
    (i: number): 'active' | 'ended' | undefined =>
      m[i];

  it('ended early: stages never started are skipped', () => {
    expect(
      stageStatuses({ count: 3, current: 1, ended: true, pad: pads({ 0: 'ended', 1: 'ended' }) }),
    ).toEqual(['done', 'done', 'skipped']);
  });
});

describe('overallRecommendation', () => {
  const stage = (
    durationMin: 15 | 20 | 30 | 45,
    recommendation: Recommendation | null,
  ): Pick<InterviewStageView, 'stage' | 'result'> => ({
    stage: { kind: 'questions', topics: ['probability'], durationMin },
    result: recommendation === null ? null : { report: 'ready', recommendation },
  });

  it('is the one stage when only one is assessed', () => {
    expect(overallRecommendation([stage(20, 'hire'), stage(30, null)])).toBe('hire');
  });
});

describe('presets', () => {
  it('every track has presets, each with a unique id and a valid plan', () => {
    const ids = INTERVIEW_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const track of TRACKS) expect(presetsOf(track).length).toBeGreaterThan(0);
    for (const preset of INTERVIEW_PRESETS) {
      for (const language of ['cpp', 'python', 'java'] as const) {
        const stages = presetStages(preset, language);
        expect(
          CreateInterviewRequest.safeParse({ track: preset.track, preset: preset.id, stages })
            .success,
          `${preset.id} in ${language}`,
        ).toBe(true);
      }
    }
  });
});
