import type { StageKind } from '@ipp/contracts';
import { CodeXmlIcon, type LucideIcon, MessagesSquareIcon, TrendingUpIcon } from 'lucide-react';

export const STAGE_ICON: Record<StageKind, LucideIcon> = {
  coding: CodeXmlIcon,
  questions: MessagesSquareIcon,
  game: TrendingUpIcon,
};
