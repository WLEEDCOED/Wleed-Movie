import Link from 'next/link';
import { notFound } from 'next/navigation';

export const metadata = {
  title: 'Arabic Subtitle Trial | WleedMovie',
  robots: { index: false, follow: false },
};

export default function SubtitleTrialPage() {
  if (process.env.NEXT_PUBLIC_AUTO_ARABIC_SUBTITLES_TRIAL !== 'true') notFound();

  return (
    <div dir="rtl" className="content-shell pt-36 pb-24 max-w-3xl space-y-6">
      <p className="text-sm text-neutral-300">WLEEDMOVIE · نسخة تجريبية مستقلة</p>
      <h1 className="text-3xl sm:text-4xl font-bold">الترجمة العربية داخل المشغل</h1>
      <p className="text-neutral-200 leading-8">افتح فيلمًا أو حلقة واختر Vidora. يبحث الموقع عن ملف عربي من المصادر الحالية، ويربطه بالمشغل ليختاره تلقائيًا. حظر النوافذ المنبثقة يبقى مفعّلًا.</p>
      <div className="glass rounded-2xl p-5 space-y-3">
        <p className="leading-7 text-neutral-300">جرّب ظهور الترجمة والتقديم والاستئناف والتكبير. دقة المزامنة تعتمد على تطابق نسخة الفيديو مع ملف الترجمة. هذه التجربة لا تنتج ترجمة صوتية للأعمال التي لا يتوفر لها ملف عربي.</p>
        <p className="text-neutral-300">موقعك الأساسي كما هو. يمكن إيقاف هذه التجربة والرجوع له مباشرة.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/movie/603#watch" className="rounded-xl border border-neutral-600 px-5 py-3 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-white">The Matrix</Link>
        <Link href="/watch/tv/1421/2/19" className="rounded-xl border border-neutral-600 px-5 py-3 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-white">Modern Family · S2 E19</Link>
        <Link href="/search" className="rounded-xl border border-neutral-600 px-5 py-3 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-white">اختر عملًا آخر</Link>
      </div>
      <a href="https://cinema-three-wheat.vercel.app/" className="inline-block text-neutral-300 underline underline-offset-4">العودة للموقع الأساسي</a>
    </div>
  );
}
