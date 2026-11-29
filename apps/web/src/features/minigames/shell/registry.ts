/**
 * Where each game's module is. Loaded on demand, so the lobby and a game's page carry only the
 * game being played.
 */
import type { Minigame } from '@ipp/contracts';
import type { AnyMinigameModule } from './types';

export const MINIGAME_LOADERS: Record<Minigame, () => Promise<AnyMinigameModule>> = {
  'arithmetic-sprint': () => import('../arithmetic-sprint/game').then((m) => m.default),
  sequences: () => import('../sequences/game').then((m) => m.default),
  'digit-span': () => import('../digit-span/game').then((m) => m.default),
  'grid-memory': () => import('../grid-memory/game').then((m) => m.default),
  'task-switch': () => import('../task-switch/game').then((m) => m.default),
  flanker: () => import('../flanker/game').then((m) => m.default),
  'code-compare': () => import('../code-compare/game').then((m) => m.default),
  tower: () => import('../tower/game').then((m) => m.default),
  'target-number': () => import('../target-number/game').then((m) => m.default),
  deduction: () => import('../deduction/game').then((m) => m.default),
  balloon: () => import('../balloon/game').then((m) => m.default),
  intervals: () => import('../intervals/game').then((m) => m.default),
  likelihood: () => import('../likelihood/game').then((m) => m.default),
  'order-book': () => import('../order-book/game').then((m) => m.default),
};
