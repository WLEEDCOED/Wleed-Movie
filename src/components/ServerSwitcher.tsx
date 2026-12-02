'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import PlayerFrame from './PlayerFrame';
import { getWatchServer, recordWatchVisit, type WatchInfo } from '@/lib/watch-history';
import { getSubtitleDownloadUrl, SUBTITLE_SOURCE_NAMES, type SubtitleSource } from '@/lib/servers';
import { withAutomaticArabicSubtitles } from '@/lib/automatic-subtitles';

const noSubscription = () => () => {};
const serverSnapshot = () => undefined;
const getSiteOrigin = () => window.location.origin;
const subtitleTrial = process.env.NEXT_PUBLIC_AUTO_ARABIC_SUBTITLES_TRIAL === 'true';

interface Server {
  id: string;
  name: string;
  embedUrl: string;
  language: string | null;
  quality: string | null;
  isTrusted: boolean;
}

interface ServerSwitcherProps {
  servers: Server[];
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  season?: number;
  episode?: number;
  watchInfo?: WatchInfo;
}

export default function ServerSwitcher({
  servers,
  tmdbId,
  mediaType = 'movie',
  season,
  episode,
  watchInfo,
}: ServerSwitcherProps) {
  const defaultServer =
    servers.find((s) => s.isTrusted) || servers[0] || null;
  const savedServerId = useSyncExternalStore(
    noSubscription,
    () => watchInfo ? getWatchServer(watchInfo) : null,
    serverSnapshot,
  );
  const [selection, setSelection] = useState<{ video: string; id: string } | null>(null);
  const [serversAllowingPopups, setServersAllowingPopups] = useState<string[]>([]);
  const [atlanticRefreshKey, setAtlanticRefreshKey] = useState(0);
  const [availability, setAvailability] = useState<{ key: string; sources: SubtitleSource[] } | null>(null);
  const [checkingSubtitles, setCheckingSubtitles] = useState(false);
  const [automaticSubtitles, setAutomaticSubtitles] = useState(true);
  const siteOrigin = useSyncExternalStore(noSubscription, getSiteOrigin, serverSnapshot);
  const availabilityKey = `${mediaType}-${tmdbId ?? 0}-${season ?? 0}-${episode ?? 0}`;
  const activeServerId = selection?.video === availabilityKey ? selection.id : savedServerId;
  const activeServer = servers.find(server => server.id === activeServerId) ?? defaultServer;
  const subSources = availability?.key === availabilityKey ? availability.sources : null;
  const subAvailable = subSources ? subSources.length > 0 : null;
  const blockPopups = !activeServer || !serversAllowingPopups.includes(activeServer.id);
  const playerUrl = subtitleTrial && automaticSubtitles && activeServer?.id === 'vidora' && tmdbId && siteOrigin
    ? withAutomaticArabicSubtitles(activeServer.embedUrl, siteOrigin, { tmdbId, mediaType, season, episode })
    : activeServer?.embedUrl;

  useEffect(() => {
    if (!tmdbId) return;
    const controller = new AbortController();
    const continueKey = `${mediaType}-${tmdbId}-${season ?? 0}-${episode ?? 0}`;
    let freshOnContinue = false;
    try {
      freshOnContinue = sessionStorage.getItem('refresh-subtitles-on-continue') === continueKey;
      if (freshOnContinue) sessionStorage.removeItem('refresh-subtitles-on-continue');
    } catch { /* Storage may be disabled. */ }
    const refreshTimer = freshOnContinue
      ? window.setTimeout(() => setAtlanticRefreshKey(key => key + 1), 0)
      : null;
    const checkUrl = `/api/subtitles/vtt?tmdbId=${tmdbId}&type=${mediaType}${season ? `&season=${season}&episode=${episode}` : ''}&check=true${freshOnContinue ? '&refresh=true' : ''}`;
    fetch(checkUrl, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Subtitle check failed');
        const { sources } = await response.json() as { sources: SubtitleSource[] };
        if (!controller.signal.aborted) setAvailability({ key: availabilityKey, sources });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailability({ key: availabilityKey, sources: [] }); });
    return () => {
      controller.abort();
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
    };
  }, [tmdbId, mediaType, season, episode, availabilityKey]);

  useEffect(() => {
    const refreshRestoredPlayer = (event: PageTransitionEvent) => {
      if (event.persisted && activeServer?.id === 'atlantic') {
        setAtlanticRefreshKey(key => key + 1);
      }
    };
    window.addEventListener('pageshow', refreshRestoredPlayer);
    return () => window.removeEventListener('pageshow', refreshRestoredPlayer);
  }, [activeServer?.id]);

  const recheckSubtitles = async () => {
    if (!tmdbId || checkingSubtitles) return;
    setCheckingSubtitles(true);
    try {
      const url = `/api/subtitles/vtt?tmdbId=${tmdbId}&type=${mediaType}${season ? `&season=${season}&episode=${episode}` : ''}&check=true&refresh=true`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error('Subtitle check failed');
      const { sources } = await response.json() as { sources: SubtitleSource[] };
      setAvailability({ key: availabilityKey, sources });
    } catch {
      setAvailability({ key: availabilityKey, sources: [] });
    } finally {
      setCheckingSubtitles(false);
    }
  };


  if (servers.length === 0) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-neutral-800 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
        </div>
        <p className="text-neutral-400 text-lg">لا توجد خوادم متاحة حالياً</p>
      </div>
    );
  }

  return (
    <div className="watch-switcher space-y-4">
      {activeServer && playerUrl && savedServerId !== undefined ? (
        <PlayerFrame src={playerUrl} title={`مشغل ${activeServer.name}`} watchInfo={watchInfo} blockPopups={blockPopups} refreshKey={activeServer.id === 'atlantic' ? atlanticRefreshKey : 0} />
      ) : (
        <div className="relative rounded-2xl overflow-hidden bg-black border border-neutral-800/50 shadow-2xl shadow-black/50">
          <div className="aspect-video relative flex items-center justify-center">
            <p className="text-neutral-500">اختر خادماً للمشاهدة</p>
          </div>
        </div>
      )}


      {/* خوادم المشاهدة */}
      {servers.length > 1 && (
        <div className="watch-server-list flex items-center gap-2 flex-wrap pt-1">
          <span className="text-xs text-neutral-400 font-medium ml-2">السيرفر:</span>
          {servers.map((server) => (
            <button
              key={server.id}
              type="button"
              onClick={() => {
                setSelection({ video: availabilityKey, id: server.id });
                if (watchInfo) recordWatchVisit(watchInfo, server.id);
              }}
              aria-pressed={activeServer?.id === server.id}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                activeServer?.id === server.id
                  ? 'bg-red-600 text-white shadow-lg shadow-red-900/30 ring-1 ring-red-400'
                  : 'bg-neutral-900/80 text-neutral-300 hover:text-white hover:bg-neutral-800 border border-neutral-800'
              }`}
            >
              <span>{server.name}</span>
            </button>
          ))}
        </div>
      )}

      {subtitleTrial && activeServer?.id === 'vidora' && (
        <div dir="rtl" className="glass rounded-xl border border-neutral-700/60 p-4 text-sm space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={automaticSubtitles} onChange={event => setAutomaticSubtitles(event.target.checked)}
              className="h-5 w-5 accent-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" />
            <strong>إضافة الترجمة العربية تلقائيًا — تجريبي</strong>
          </label>
          <p className="text-neutral-300 leading-relaxed">يضيف ملف العربية المتوفر داخل Vidora ويختاره تلقائيًا. توقيته بحسب الملف المتاح؛ يمكن تعديل التأخير من إعدادات الترجمة داخل المشغل.</p>
          <p className="text-neutral-400 text-xs">إذا لم يتوفر ملف عربي، تبقى خيارات المشغل الأصلية متاحة. تغيير الخيار يعيد تحميل المشغل مع محاولة استئناف الموضع المحفوظ.</p>
        </div>
      )}

      {activeServer && <button
        type="button"
        onClick={() => setServersAllowingPopups((current) =>
          current.includes(activeServer.id)
            ? current.filter((id) => id !== activeServer.id)
            : [...current, activeServer.id]
        )}
        aria-pressed={blockPopups}
        title="يعيد تحميل المشغل ويغيّر منع النوافذ المنبثقة لهذا السيرفر فقط"
        className={`rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
          blockPopups
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            : 'border-neutral-700 bg-neutral-900/80 text-neutral-300 hover:bg-neutral-800'
        }`}
      >
        منع النوافذ المنبثقة: {blockPopups ? 'مفعّل' : 'متوقف'}
      </button>}

      {/* توفر ملف الترجمة للتحميل */}
      {tmdbId && (
        <div className="glass rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border border-neutral-800/80">
          <div className="flex items-center gap-2 flex-wrap">
            {subAvailable === null ? (
              <span className="text-neutral-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-neutral-600 animate-pulse" />
                جاري التحقق من توفر الترجمة العربية...
              </span>
            ) : subAvailable ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  ملف ترجمة عربية متوفر
                </span>
                <span className="text-neutral-300">
                  يمكن تحميله من هنا، أو استخدام الترجمة داخل المشغل إن توفرت.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1.5 text-amber-400 font-medium bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                  <span>⚠️</span>
                  لم نجد ملف ترجمة عربية لهذا العمل حاليًا
                </span>
                <span className="text-neutral-500 text-[11px]">
                  قد تتوفر ترجمة داخل المشغل نفسه.
                </span>
              </div>
            )}
          </div>

          {subAvailable ? (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <a
              href={getSubtitleDownloadUrl(tmdbId, mediaType, season, episode)}
              download
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-white border border-neutral-700/60 transition-all font-medium whitespace-nowrap self-start sm:self-auto cursor-pointer"
              title="تحميل ملف الترجمة العربية بصيغة SRT"
            >
              <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>📥 تحميل ملف الترجمة (SRT)</span>
            </a>
            {subSources?.map(source => (
              <a key={source.id}
                href={source.pageUrl ?? getSubtitleDownloadUrl(tmdbId, mediaType, season, episode, source.id)}
                target={source.pageUrl ? '_blank' : undefined}
                rel={source.pageUrl ? 'noopener noreferrer' : undefined}
                download={source.pageUrl ? undefined : true}
                className="rounded-lg border border-neutral-700/60 bg-neutral-900 px-3 py-1.5 font-medium text-neutral-200 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {SUBTITLE_SOURCE_NAMES[source.id]} {source.pageUrl ? '↗' : '(SRT)'}
              </a>
            ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={recheckSubtitles}
              disabled={checkingSubtitles}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-900 text-neutral-200 hover:bg-neutral-800 border border-neutral-700/60 text-[11px] font-medium whitespace-nowrap self-start sm:self-auto disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {checkingSubtitles ? 'جاري إعادة الفحص...' : 'إعادة فحص الترجمة'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
