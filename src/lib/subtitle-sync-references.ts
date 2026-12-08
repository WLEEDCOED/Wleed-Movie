import { getMediaImdbId } from './tmdb';
import { MAX_SUBTITLE_LENGTH, parseSubtitle } from './subtitle-sync';

/** Independent subtitle references, not proof of the current embed's video cut. */
export async function findSubtitleReferences(tmdbId: number, type: 'movie' | 'tv', season: number, episode: number): Promise<string[]> {
  try {
    const imdb = await getMediaImdbId(tmdbId, type);
    if (!imdb) return [];
    const kind = type === 'tv' ? 'series' : 'movie';
    const id = type === 'tv' ? [imdb, season, episode].join(':') : imdb;
    const response = await fetch(`https://opensubtitles-v3.strem.io/subtitles/${kind}/${id}.json`, {
      next: { revalidate: 300 }, signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return [];
    const data = await response.json() as { subtitles?: { lang?: string; url?: string }[] };
    const urls = new Set<string>();
    for (const row of data.subtitles ?? []) {
      if (!['eng', 'en'].includes(row.lang ?? '') || !row.url) continue;
      try {
        const url = new URL(row.url);
        if (url.protocol === 'https:' && !url.port && !url.username && !url.password &&
            (/^subs\d*\.strem\.io$/.test(url.hostname) || url.hostname === 'opensubtitles-v3.strem.io')) {
          urls.add(url.href);
        }
      } catch { /* Ignore malformed provider URLs. */ }
      if (urls.size === 3) break;
    }
    const texts = await Promise.all([...urls].map(async url => {
      try {
        const file = await fetch(url, { redirect: 'error', next: { revalidate: 3600 }, signal: AbortSignal.timeout(6500) });
        if (!file.ok || Number(file.headers.get('content-length')) > MAX_SUBTITLE_LENGTH) return null;
        const text = await file.text();
        return text.length <= MAX_SUBTITLE_LENGTH && parseSubtitle(text).length >= 60 ? text : null;
      } catch { return null; }
    }));
    return [...new Set(texts.filter((text): text is string => text !== null))];
  } catch { return []; }
}
