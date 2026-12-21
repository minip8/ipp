import type { QuizDifficulty } from '@ipp/contracts';
import type { QuantContextEntry, QuantGameSlotEntry } from '../types';

export const isGameEntry = (e: QuantContextEntry): e is QuantGameSlotEntry => e.kind === 'game';

export const entryPrompt = (e: QuantContextEntry): string =>
  isGameEntry(e) ? e.game.prompt : e.question.prompt;

export const entryHints = (e: QuantContextEntry): readonly string[] =>
  isGameEntry(e) ? e.game.hints : (e.question.hints ?? []);

export const entryTopic = (e: QuantContextEntry): string =>
  isGameEntry(e) ? e.game.topic : e.question.topic;

export const entryDifficulty = (e: QuantContextEntry): QuizDifficulty =>
  isGameEntry(e) ? e.game.difficulty : e.question.difficulty;

export const entryType = (e: QuantContextEntry): 'short' | 'numeric' | 'game' =>
  isGameEntry(e) ? 'game' : e.question.type;
