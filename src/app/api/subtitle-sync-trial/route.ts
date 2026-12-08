import { createHash } from 'node:crypto';
import { fetchArabicSubtitle } from '@/lib/subtitles-helper';
import { parseSubtitle, serializeSubtitle, shiftCues } from '@/lib/subtitle-sync';
import { findSubtitleReferences } from '@/lib/subtitle-sync-references';

const headers = {
  'Content-Type': 'text/vtt; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
};

export async function GET(request: Request) {
  if (process.env.NEXT_PUBLIC_AUTO_ARABIC_SUBTITLES_TRIAL !== 'true') return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const tmdbId = Number(params.get('tmdbId'));
  const type = params.get('type');
  const season = Number(params.get('season') ?? 1);
  const episode = Number(params.get('episode') ?? 1);
  const offset = Number(params.get('offset') ?? 0);
  const etag = params.get('version');
  if ((type !== 'movie' && type !== 'tv') || !Number.isSafeInteger(tmdbId) || tmdbId < 1 ||
      !Number.isSafeInteger(season) || season < 0 || !Number.isSafeInteger(episode) || episode < 1 ||
      !Number.isInteger(offset) || Math.abs(offset) > 30_000 || offset % 250 !== 0 ||
      (etag !== null && !/^[a-f0-9]{64}$/.test(etag)) || (offset !== 0 && !etag)) {
    return new Response(null, { status: 400, headers });
  }
  const includeReferences = params.get('references') === 'true';
  const [result, references] = await Promise.all([
    fetchArabicSubtitle(tmdbId, type, season, episode),
    includeReferences ? findSubtitleReferences(tmdbId, type, season, episode) : Promise.resolve([]),
  ]);
  if (!result.hasSub) return new Response(null, { status: 404, headers });
  const version = createHash('sha256').update(result.vtt).digest('hex');
  if (etag && etag !== version) return new Response(null, { status: 409, headers });
  if (includeReferences) {
    return Response.json({ arabic: result.vtt, version, references, verifiedAgainstVideo: false }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  try {
    const body = offset === 0 ? result.vtt : serializeSubtitle(shiftCues(parseSubtitle(result.vtt), offset), 'vtt');
    return new Response(body, { headers: { ...headers, 'X-Subtitle-Version': version } });
  } catch {
    return new Response(null, { status: 422, headers });
  }
}
