'use client';

import { useEffect, useRef, useState } from 'react';
import PlayerFrame from '@/components/PlayerFrame';
import { generateMovieServers, generateTVServers } from '@/lib/servers';
import {
  activeCaption, alignSubtitles, MAX_SUBTITLE_LENGTH, parseSubtitle,
  serializeSubtitle, shiftCues, type Cue,
} from '@/lib/subtitle-sync';

const titles = [
  { id: 1421, type: 'tv', season: 2, episode: 19, label: 'Modern Family · S2 E19' },
  { id: 603, type: 'movie', season: 1, episode: 1, label: 'The Matrix' },
] as const;
const button = 'rounded-xl border border-neutral-600 bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50';
const injectedDelay = 3000;

type Result = { demo: boolean; offset: number; cues: Cue[]; track: string };

function CineSrcCaptions({ cues }: { cues: Cue[] }) {
  const layer = useRef<HTMLDivElement>(null);
  const [caption, setCaption] = useState('');

  useEffect(() => {
    let episodeChanged = false;
    const onMessage = (event: MessageEvent) => {
      const iframe = layer.current?.parentElement?.querySelector('iframe');
      if (event.origin !== 'https://cinesrc.st' || event.source !== iframe?.contentWindow) return;
      const data = event.data;
      if (data?.type === 'cinesrc:nextepisode') episodeChanged = true;
      if (episodeChanged || data?.type === 'cinesrc:seeking' || data?.type === 'cinesrc:ended') {
        setCaption('');
        return;
      }
      if ((data?.type === 'cinesrc:timeupdate' || data?.type === 'cinesrc:seeked') &&
          typeof data.currentTime === 'number' && Number.isFinite(data.currentTime) && data.currentTime >= 0) {
        setCaption(activeCaption(cues, data.currentTime));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [cues]);

  return (
    <div ref={layer} data-caption-layer dir="rtl" className="pointer-events-none absolute inset-x-3 bottom-[15%] z-10 flex justify-center text-center">
      {caption && <span className="max-w-4/5 whitespace-pre-line rounded bg-black/90 px-2.5 py-1 text-sm font-semibold text-white sm:text-xl">{caption}</span>}
    </div>
  );
}

function downloadSubtitle(cues: Cue[]) {
  const blob = new Blob(['\uFEFF', serializeSubtitle(cues, 'srt')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'wleedmovie-arabic-synced.srt';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TitleTrial({ title }: { title: typeof titles[number] }) {
  const servers = title.type === 'movie'
    ? generateMovieServers(title.id)
    : generateTVServers(title.id, title.season, title.episode);
  const [selected, setSelected] = useState('vidora');
  const [reference, setReference] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const server = servers.find(item => item.id === selected)!;
  let playerUrl = server.embedUrl;
  if (result && selected === 'vidora') {
    const player = new URL(playerUrl);
    player.searchParams.set('sub_file', result.track);
    player.searchParams.set('sub_label', 'العربية (SYNC LAB)');
    playerUrl = player.href;
  }
  if (selected === 'cinesrc') {
    const player = new URL(playerUrl);
    player.searchParams.set('autonext', 'false');
    playerUrl = player.href;
  }

  async function run(demo: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      if (!demo && (!reference || reference.size > MAX_SUBTITLE_LENGTH)) {
        throw new Error('اختر ملف مرجع SRT أو VTT بحجم أقل من 1 ميغابايت.');
      }
      const track = new URL('/api/subtitle-sync-trial', window.location.origin);
      track.searchParams.set('tmdbId', String(title.id));
      track.searchParams.set('type', title.type);
      if (title.type === 'tv') {
        track.searchParams.set('season', String(title.season));
        track.searchParams.set('episode', String(title.episode));
      }
      const response = await fetch(track, { signal: AbortSignal.timeout(35_000) });
      if (!response.ok) throw new Error('تعذّر جلب ملف العربية لهذا العمل حاليًا.');
      const version = response.headers.get('X-Subtitle-Version');
      if (!version) throw new Error('تعذّر التحقق من نسخة ملف الترجمة.');
      const arabic = parseSubtitle(await response.text());
      const referenceCues = demo ? arabic : parseSubtitle(await reference!.text());
      const candidate = demo ? shiftCues(arabic, injectedDelay) : arabic;
      const offset = await alignSubtitles(referenceCues, candidate);
      if (offset === null) throw new Error('ما وجد المحرك تطابقًا واضحًا مع المرجع ولم يطبّق أي تعديل.');
      if (demo && offset !== -injectedDelay) throw new Error('اختبار التأخير لم يُرجع القيمة المتوقعة.');
      const fileOffset = demo ? 0 : offset;
      track.searchParams.set('offset', String(fileOffset));
      track.searchParams.set('version', version);
      setResult({ demo, offset, cues: shiftCues(candidate, offset), track: track.href });
    } catch (cause) {
      const message = cause instanceof Error && /[\u0600-\u06FF]/.test(cause.message)
        ? cause.message : 'تعذّر إكمال المزامنة. جرّب مرة ثانية.';
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="glass rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button className={button + ' border-amber-400/70'} type="button" disabled={busy} onClick={() => void run(true)}>اختبر تأخير ٣ ثوانٍ</button>
          <button className={button} type="button" disabled={!reference || busy} onClick={() => void run(false)}>زامن باستخدام الملف المرجعي</button>
        </div>
        <label className="block text-sm text-neutral-200">
          ملف مرجعي من نفس نسخة البث (SRT أو VTT)
          <input className="mt-2 block w-full max-w-sm text-sm file:me-2 file:rounded-lg file:border-0 file:bg-neutral-800 file:px-3 file:py-2 file:text-white" type="file"
            accept=".srt,.vtt" disabled={busy} onChange={event => setReference(event.target.files?.[0] ?? null)} />
        </label>
        <p className="text-sm leading-6 text-neutral-300">اختبار الـ٣ ثواني يقيس تصحيح المحرك باستعمال نسخة متأخرة من ملف العربية نفسه. للتحقق من التوقيت مع الحوار، اختر مرجعًا مضبوطًا على نسخة المشغّل.</p>
        <div role="status" aria-live="polite">
          {busy && <p className="text-sm text-amber-200">جاري جلب الترجمة ومقارنة التوقيت…</p>}
          {error && <p className="text-sm text-red-300">{error}</p>}
          {result && <p className="text-sm font-semibold text-emerald-300">
            {result.demo ? 'نتيجة الاختبار' : 'التعديل حسب المرجع'}{' '}
            {result.offset === 0 ? '٠ ثانية' : (result.offset < 0 ? 'تقديم ' : 'تأخير ') + Math.abs(result.offset / 1000).toLocaleString('ar-SA') + ' ثانية'}
          </p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="مشغلات الاختبار">
        {servers.map(item => <button className={button + (item.id === selected ? ' border-red-400 bg-red-800' : '')} key={item.id} type="button"
          aria-pressed={item.id === selected} onClick={() => setSelected(item.id)}>{item.name}</button>)}
      </div>
      <PlayerFrame key={selected} src={playerUrl} blockPopups title={'اختبار ' + server.name}>
        {result && selected === 'cinesrc' && <CineSrcCaptions cues={result.cues} />}
      </PlayerFrame>
      <p className="text-sm leading-6 text-neutral-300">
        {selected === 'vidora' && 'Vidora يحمّل ملف العربية من صفحة الاختبار بعد ظهور النتيجة.'}
        {selected === 'cinesrc' && 'CineSrc يعرض العربية فوق الفيديو حسب وقت التشغيل. عطّل ترجمته الداخلية إذا ظهر النص مرتين، واستخدم زر تكبير الموقع لإبقاء النص ظاهرًا.'}
        {selected === 'atlantic' && 'Atlantic: بعد ظهور النتيجة، حمّل الملف المصحّح ثم ارفعه من Captions → Upload subtitle file.'}
      </p>
      {result && <button className={button} type="button" onClick={() => downloadSubtitle(result.cues)}>تحميل الترجمة المصحّحة (SRT)</button>}
    </div>
  );
}

export default function SubtitleSyncTrial() {
  const [index, setIndex] = useState(0);
  return (
    <section dir="rtl" className="content-shell pt-28 pb-24 sm:pt-36 space-y-6">
      <h1 className="text-3xl font-bold sm:text-4xl">تجربة مزامنة الترجمة</h1>
      <label className="flex items-center gap-3 text-sm text-neutral-200">
        العمل
        <select value={index} onChange={event => setIndex(Number(event.target.value))}
          className="min-w-0 rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-sm text-white" dir="ltr">
          {titles.map((title, itemIndex) => <option key={title.id} value={itemIndex}>{title.label}</option>)}
        </select>
      </label>
      <TitleTrial key={index} title={titles[index]} />
      <a className="inline-block text-xs text-neutral-400 underline" href="/subtitle-sync-engine-license.txt">رخصة محرك Stremio (MIT)</a>
    </section>
  );
}
