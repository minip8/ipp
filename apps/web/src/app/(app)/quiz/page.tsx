import type { Metadata } from 'next';
import { Suspense } from 'react';
import { QuizRedirect } from '@/features/track/quiz-redirect';

export const metadata: Metadata = { title: 'Practice' };

export default function QuizPage() {
  return (
    <Suspense>
      <QuizRedirect />
    </Suspense>
  );
}
