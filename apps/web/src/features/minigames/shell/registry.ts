import type { Minigame } from '@ipp/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { AnyMinigameModule } from './types';

const MINIGAME_LOADERS: Record<Minigame, () => Promise<AnyMinigameModule>> = {
  'arithmetic-sprint': () => import('../arithmetic-sprint/game').then((m) => m.default),
  sequences: () => import('../sequences/game').then((m) => m.default),
  'fair-stake': () => import('../fair-stake/game').then((m) => m.default),
  'quick-estimates': () => import('../quick-estimates/game').then((m) => m.default),
  'digit-span': () => import('../digit-span/game').then((m) => m.default),
  'grid-memory': () => import('../grid-memory/game').then((m) => m.default),
  'task-switch': () => import('../task-switch/game').then((m) => m.default),
  flanker: () => import('../flanker/game').then((m) => m.default),
  'code-compare': () => import('../code-compare/game').then((m) => m.default),
  'go-or-hold': () => import('../go-or-hold/game').then((m) => m.default),
  'stop-the-needle': () => import('../stop-the-needle/game').then((m) => m.default),
  intercept: () => import('../intercept/game').then((m) => m.default),
  tower: () => import('../tower/game').then((m) => m.default),
  'target-number': () => import('../target-number/game').then((m) => m.default),
  deduction: () => import('../deduction/game').then((m) => m.default),
  'sliding-blocks': () => import('../sliding-blocks/game').then((m) => m.default),
  'shape-code': () => import('../shape-code/game').then((m) => m.default),
  'missing-shape': () => import('../missing-shape/game').then((m) => m.default),
  rotation: () => import('../rotation/game').then((m) => m.default),
  balloon: () => import('../balloon/game').then((m) => m.default),
  intervals: () => import('../intervals/game').then((m) => m.default),
  likelihood: () => import('../likelihood/game').then((m) => m.default),
  'order-book': () => import('../order-book/game').then((m) => m.default),
  'best-bet': () => import('../best-bet/game').then((m) => m.default),
};

export const moduleQuery = (game: Minigame) =>
  queryOptions({
    queryKey: ['minigame-module', game],
    queryFn: MINIGAME_LOADERS[game],
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
