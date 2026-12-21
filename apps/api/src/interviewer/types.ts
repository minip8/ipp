import type { QuizQuestion } from '@ipp/contracts';

export type {
  AiScope,
  DiscussionStep,
  InterviewContext,
  Interviewer,
  InterviewerDeps,
  ModelUsage,
  NewMessage,
  QuantContext,
  QuantQuestion,
  QuantReviewResult,
  QuantRoomContext,
  QuantStep,
  QuantStepResult,
  ResolvedKey,
  ReviewResult,
  RoomContext,
  ShortAnswerGrade,
  StagePosition,
  Trigger,
} from '@ipp/interviewer';

export type QuizQuestionShort = Extract<QuizQuestion, { type: 'short' }>;
