import type { Metadata } from 'next';
import { ProblemPage } from '@/features/problem/problem-page';

export const metadata: Metadata = { title: 'Problem' };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProblemPage key={slug} slug={slug} />;
}
