import type { Metadata } from 'next';
import { ConnectEditor } from '@/features/editors/connect-editor';

export const metadata: Metadata = { title: 'Connect your editor' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  return <ConnectEditor code={typeof code === 'string' ? code : ''} />;
}
