export type TajwidRule =
  | 'ghunnah'
  | 'qalqalah'
  | 'allah'
  | 'mad'
  | 'iqlab'
  | 'idgham-big'
  | 'idgham-bil'
  | 'ikhfa'
  | 'ikhfa-syafawi';

export interface TajwidSegment {
  text: string;
  rule: TajwidRule | null;
}

export const TAJWID_CLASS_MAP: Record<TajwidRule, string> = {
  ghunnah: 'tajwid-ghunnah',
  qalqalah: 'tajwid-qalqalah',
  allah: 'tajwid-allah',
  mad: 'tajwid-mad',
  iqlab: 'tajwid-iqlab',
  'idgham-big': 'tajwid-idgham-big',
  'idgham-bil': 'tajwid-idgham-bil',
  ikhfa: 'tajwid-ikhfa',
  'ikhfa-syafawi': 'tajwid-ikhfa-syafawi',
};

const IKHFA_CHARS = 'تثجدذزسشصضطظفقك';
const IDGHAM_BIGHUNNAH_CHARS = 'ينمو';
const IDGHAM_BILAGHUNNAH_CHARS = 'لر';

const SUKUN = '[\\u0652\\u06E1]';
const TANWIN = '[\\u064B\\u064C\\u064D]';
const HARAKAT_OPT = '[\\u064E\\u064F\\u0650]?';
const NUN_SUKUN_OR_TANWIN = `(?:\\u0646${SUKUN}|${TANWIN})`;
const MIM_SUKUN = `\\u0645${SUKUN}`;

/**
 * Pure Tajwid tokenizer.
 * - Uses strict Arabic-only character classes (no stray spaces or Latin letters).
 * - Preserves exact source text (concatenating all segments reproduces input verbatim).
 * - Never outputs raw HTML, so React renders spans safely with zero XSS risk.
 */
export function tokenizeTajwid(text: string): TajwidSegment[] {
  if (!text) return [];

  // Ordered by specificity: Lafadz Allah, Ghunnah Musyaddah, Qalqalah, Iqlab,
  // Idgham Bighunnah, Idgham Bilaghunnah, Ikhfa Haqiqi, Ikhfa Syafawi, Idgham Mimi, Mad.
  const pattern = new RegExp(
    [
      `(?<allah>(?:\\u0644\\u0650)?(?:\\u0627\\u064E?\\u0644\\u0644(?:\\u0651\\u0670|\\u0670\\u0651|\\u0651\\u064E|\\u064E\\u0651)?\\u0647[\\u064E\\u064F\\u0650]?))`,
      `(?<ghunnah>[نم](?:\\u0651${HARAKAT_OPT}|[\\u064E\\u064F\\u0650]\\u0651))`,
      `(?<qalqalah>[قطبجد]${SUKUN})`,
      `(?<iqlab>(?:${NUN_SUKUN_OR_TANWIN}(?=\\s*ب)|[\\u06E2\\u06ED]))`,
      `(?<idghamBig>${NUN_SUKUN_OR_TANWIN}(?=\\s*[${IDGHAM_BIGHUNNAH_CHARS}]))`,
      `(?<idghamBil>${NUN_SUKUN_OR_TANWIN}(?=\\s*[${IDGHAM_BILAGHUNNAH_CHARS}]))`,
      `(?<ikhfa>${NUN_SUKUN_OR_TANWIN}(?=\\s*[${IKHFA_CHARS}]))`,
      `(?<ikhfaSyafawi>${MIM_SUKUN}(?=\\s*ب))`,
      `(?<idghamMimi>${MIM_SUKUN}(?=\\s*م))`,
      `(?<mad>[\\u0621-\\u064A\\u0671]${HARAKAT_OPT}\\u0653)`,
    ].join('|'),
    'gu'
  );

  const segments: TajwidSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    const matchedText = match[0];
    if (!matchedText) continue;

    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start), rule: null });
    }

    const groups = match.groups ?? {};
    let rule: TajwidRule | null = null;
    if (groups.allah) rule = 'allah';
    else if (groups.ghunnah || groups.idghamMimi) rule = 'ghunnah';
    else if (groups.qalqalah) rule = 'qalqalah';
    else if (groups.iqlab) rule = 'iqlab';
    else if (groups.idghamBig) rule = 'idgham-big';
    else if (groups.idghamBil) rule = 'idgham-bil';
    else if (groups.ikhfa) rule = 'ikhfa';
    else if (groups.ikhfaSyafawi) rule = 'ikhfa-syafawi';
    else if (groups.mad) rule = 'mad';

    segments.push({ text: matchedText, rule });
    lastIndex = start + matchedText.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), rule: null });
  }

  return segments;
}
