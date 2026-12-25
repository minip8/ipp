import type { MinigameSpec } from '@ipp/contracts';
import type { ComponentType } from 'react';
import type { PracticeProps } from './practice';

export interface PlayProps<R> {
  mode: string;
  seed: number;
  onOver: (result: R | null) => void;
}

export interface MinigameModule<R> {
  spec: MinigameSpec<R>;
  Play: ComponentType<PlayProps<R>>;
  Review: ComponentType<{ mode: string; result: R }>;
  /** For games whose rules need trying once. */
  Practice?: ComponentType<PracticeProps>;
  summarize(result: R, mode: string): string;
  rules(mode: string): string[];
  keyboard?(mode: string): 'decimal' | 'numeric' | 'text' | null;
}

export type AnyMinigameModule = MinigameModule<unknown>;

export const defineMinigameModule = <R>(m: MinigameModule<R>): AnyMinigameModule =>
  m as unknown as AnyMinigameModule;
