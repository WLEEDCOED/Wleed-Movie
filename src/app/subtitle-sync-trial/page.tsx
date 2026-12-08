import { notFound } from 'next/navigation';
import SubtitleSyncTrial from './trial';

export const metadata = {
  title: 'Subtitle Sync Trial | WleedMovie',
  robots: { index: false, follow: false },
};

export default function SubtitleSyncTrialPage() {
  if (process.env.NEXT_PUBLIC_AUTO_ARABIC_SUBTITLES_TRIAL !== 'true') notFound();
  return <SubtitleSyncTrial />;
}
