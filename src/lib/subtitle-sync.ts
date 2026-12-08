export type Cue = { start: number; end: number; text: string };

export const MAX_SUBTITLE_LENGTH = 1_000_000;
const MAX_CUES = 12_000;

function timestamp(value: string) {
  const parts = value.replace(',', '.').split(':').map(Number);
  const [hours, minutes, seconds] = parts.length === 3 ? parts : [0, ...parts];
  return Math.round((hours * 3600 + minutes * 60 + seconds) * 1000);
}

export function parseSubtitle(text: string): Cue[] {
  if (text.length > MAX_SUBTITLE_LENGTH) throw new Error('ملف الترجمة أكبر من الحد المسموح.');
  const timing = /^\s*((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})\s+-->\s+((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})(?:\s.*)?$/;
  const cues = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).flatMap(block => {
    const lines = block.split('\n');
    if (/^(?:NOTE(?:\s|$)|STYLE$|REGION$)/.test(lines[0])) return [];
    const index = lines.findIndex(line => timing.test(line));
    if (index < 0) return [];
    const [, left, right] = lines[index].match(timing)!;
    const start = timestamp(left);
    const end = timestamp(right);
    const body = lines.slice(index + 1).join('\n').trim();
    return end > start && end <= 86_400_000 && body ? [{ start, end, text: body }] : [];
  });
  if (cues.length > MAX_CUES) throw new Error('ملف الترجمة يحتوي على عدد كبير من السطور.');
  return cues.sort((a, b) => a.start - b.start);
}

export function shiftCues(cues: Cue[], offset: number): Cue[] {
  return cues.flatMap(({ start, end, text }) => end + offset > 0
    ? [{ start: Math.max(0, start + offset), end: end + offset, text }]
    : []);
}

export function serializeSubtitle(cues: Cue[], format: 'srt' | 'vtt'): string {
  const stamp = (ms: number) => {
    const hour = Math.floor(ms / 3_600_000);
    const min = Math.floor(ms / 60_000) % 60;
    const sec = Math.floor(ms / 1_000) % 60;
    const clock = [hour, min, sec].map(value => String(value).padStart(2, '0')).join(':');
    return clock + (format === 'srt' ? ',' : '.') + String(ms % 1000).padStart(3, '0');
  };
  const blocks = cues.map((cue, index) => {
    const number = format === 'srt' ? (index + 1) + '\n' : '';
    return number + stamp(cue.start) + ' --> ' + stamp(cue.end) + '\n' + cue.text;
  });
  return (format === 'vtt' ? 'WEBVTT\n\n' : '') + blocks.join('\n\n') + '\n';
}

export function activeCaption(cues: Cue[], seconds: number): string {
  const ms = seconds * 1000;
  return cues.filter(cue => cue.start <= ms && cue.end > ms)
    .map(cue => cue.text.replace(/<[^>]*>/g, ''))
    .join('\n');
}

type AlignmentExports = {
  memory: WebAssembly.Memory;
  input_ptr: () => number;
  align_subtitles: (referenceCount: number, candidateCount: number) => number;
};

export async function alignSubtitles(reference: Cue[], candidate: Cue[]): Promise<number | null> {
  if (!reference.length || !candidate.length || reference.length > MAX_CUES || candidate.length > MAX_CUES) return null;
  const response = await fetch('/subtitle-sync-engine.wasm');
  if (!response.ok) throw new Error('تعذر تحميل محرك المزامنة.');
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
  const engine = instance.exports as unknown as AlignmentExports;
  const buffer = new Uint32Array(engine.memory.buffer, engine.input_ptr(), (reference.length + candidate.length) * 2);
  for (const [index, cue] of [...reference, ...candidate].entries()) {
    buffer[index * 2] = cue.start;
    buffer[index * 2 + 1] = cue.end;
  }
  const offset = engine.align_subtitles(reference.length, candidate.length);
  return offset === -2_147_483_648 ? null : offset;
}
