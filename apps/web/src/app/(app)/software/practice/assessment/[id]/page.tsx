import type { Metadata } from 'next';
import { AssessmentPage } from '@/features/assessment/assessment-page';

export const metadata: Metadata = { title: 'Mock assessment' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssessmentPage key={id} id={id} />;
}
