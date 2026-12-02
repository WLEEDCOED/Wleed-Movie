interface SubtitleIdentity {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  season?: number;
  episode?: number;
}

/** Only Vidora documents external tracks. Leave every other provider untouched. */
export function withAutomaticArabicSubtitles(embedUrl: string, siteOrigin: string, identity: SubtitleIdentity): string {
  try {
    const player = new URL(embedUrl);
    const site = new URL(siteOrigin);
    if (player.origin !== 'https://vidora.ac' || site.protocol !== 'https:' ||
        !Number.isSafeInteger(identity.tmdbId) || identity.tmdbId < 1) return embedUrl;
    const path = identity.mediaType === 'movie'
      ? `/movie/${identity.tmdbId}`
      : `/tv/${identity.tmdbId}/${identity.season}/${identity.episode}`;
    if (player.pathname !== path || (identity.mediaType === 'tv' &&
        (!Number.isSafeInteger(identity.season) || identity.season! < 0 ||
         !Number.isSafeInteger(identity.episode) || identity.episode! < 1))) return embedUrl;

    const subtitle = new URL('/api/subtitles/vtt', site.origin);
    subtitle.searchParams.set('tmdbId', String(identity.tmdbId));
    subtitle.searchParams.set('type', identity.mediaType);
    if (identity.mediaType === 'tv') {
      subtitle.searchParams.set('season', String(identity.season));
      subtitle.searchParams.set('episode', String(identity.episode));
    }
    player.searchParams.set('sub_file', subtitle.href);
    player.searchParams.set('sub_label', 'العربية (WLEEDMOVIE)');
    return player.href;
  } catch {
    return embedUrl;
  }
}
