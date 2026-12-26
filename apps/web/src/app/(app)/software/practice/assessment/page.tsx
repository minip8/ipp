import type { Metadata } from 'next';
import { AssessmentSetup } from '@/features/assessment/assessment-setup';

export const metadata: Metadata = { title: 'Mock assessment' };

export default function Page() {
  return <AssessmentSetup />;
}
