import type { HadithBook, HadithGrade, HadithRecord } from '../types';

export async function fetchJsonSafe<T = unknown>(url: string, timeoutMs = 6500): Promise<T> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : {});
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function normalizeArabForMatch(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSameHadithArab(lidwaArab: string, fawazArab: string): boolean {
  const a = normalizeArabForMatch(lidwaArab);
  const b = normalizeArabForMatch(fawazArab);
  if (!a || !b || a.length < 25 || b.length < 25) return false;
  const tailA = a.slice(-Math.min(55, a.length));
  const tailB = b.slice(-Math.min(55, b.length));
  if (b.includes(tailA) || a.includes(tailB)) return true;
  const midA = a.slice(-Math.min(70, a.length), -Math.min(20, Math.floor(a.length / 4)));
  return midA.length >= 24 && b.includes(midA);
}

interface FawazPayload {
  hadiths?: Array<{ hadithnumber?: number; text?: string; grades?: HadithGrade[] }>;
  metadata?: { section?: Record<string, string> };
}

async function lookupHadithGrades(
  book: HadithBook,
  num: number,
  arabText: string
): Promise<{ grades: HadithGrade[]; section: string } | null> {
  if (!book.fawazId || !arabText) return null;
  const offsets = [0, 1, -1, 2, -2, 3, -3];
  const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
  const results = await Promise.all(
    offsets.map(async (off) => {
      const cand = num + off;
      if (cand < 1) return null;
      try {
        const j = await fetchJsonSafe<FawazPayload>(`${base}/ara-${book.fawazId}/${cand}.json`, 3500);
        const item = j.hadiths?.[0];
        if (item?.text && isSameHadithArab(arabText, item.text)) {
          const secObj = j.metadata?.section ?? null;
          const sectionTitle = secObj ? Object.values(secObj).filter(Boolean)[0] : '';
          const validGrades = (item.grades ?? []).filter((g) => Boolean(g?.grade));
          return { grades: validGrades, section: sectionTitle || '' };
        }
      } catch {
        // ignore candidate lookup failures
      }
      return null;
    })
  );
  return results.find((r) => r && (r.grades.length > 0 || r.section)) ?? null;
}

export async function fetchHadithRecord(
  book: HadithBook,
  num: number,
  withGrades = false
): Promise<HadithRecord> {
  let record: HadithRecord | null = null;

  if (book.vercelId) {
    try {
      const vJson = await fetchJsonSafe<{ number?: number; id?: string; arab?: string }>(
        `https://hadis-api-id.vercel.app/hadith/${book.vercelId}/${num}`
      );
      if (vJson?.id) {
        record = {
          number: vJson.number || num,
          id: vJson.id,
          arab: vJson.arab || '',
          section: '',
          grades: [],
          sourceLabel: 'Penomoran Ensiklopedia Hadits (Lidwa ID)',
        };
      }
    } catch {
      // fall through
    }
  }

  if (!record) {
    try {
      const gJson = await fetchJsonSafe<{
        data?: { contents?: { number?: number; id?: string; arab?: string }; number?: number; id?: string; arab?: string };
      }>(`https://api.hadith.gading.dev/books/${book.id}/${num}`);
      const h = gJson?.data ? gJson.data.contents || gJson.data : null;
      if (h?.id) {
        record = {
          number: h.number || num,
          id: h.id,
          arab: h.arab || '',
          section: '',
          grades: [],
          sourceLabel: 'Penomoran Ensiklopedia Hadits (Lidwa ID)',
        };
      }
    } catch {
      // fall through
    }
  }

  if (record) {
    if (withGrades && book.fawazId && book.id !== 'bukhari' && book.id !== 'muslim' && record.arab) {
      const matched = await lookupHadithGrades(book, num, record.arab);
      if (matched) {
        record.grades = matched.grades;
        if (matched.section) record.section = matched.section;
      }
    }
    return record;
  }

  if (book.fawazId) {
    const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
    const [indJson, araJson] = await Promise.all([
      fetchJsonSafe<FawazPayload>(`${base}/ind-${book.fawazId}/${num}.json`),
      fetchJsonSafe<FawazPayload>(`${base}/ara-${book.fawazId}/${num}.json`).catch(() => null),
    ]);
    const indItem = indJson.hadiths?.[0];
    const araItem = araJson?.hadiths?.[0];
    if (indItem?.text) {
      const secObj = indJson.metadata?.section ?? null;
      const sectionTitle = secObj ? Object.values(secObj).filter(Boolean)[0] : '';
      const grades = indItem.grades?.length ? indItem.grades : araItem?.grades ?? [];
      return {
        number: indItem.hadithnumber || num,
        id: indItem.text,
        arab: araItem?.text || '',
        section: sectionTitle || '',
        grades,
        sourceLabel: 'Penomoran Internasional (Darussalam)',
      };
    }
  }

  throw new Error('Hadits tidak ditemukan');
}

export function splitHadithSanadMatan(rawText: string): { sanad: string | null; matan: string } {
  const splitRegex = /(.*?(?:bersabda[:\s]+|berkata[:\s]+|bapaknya[:\s]+|beliau[:\s]+| : ))(.*)/is;
  const match = rawText.match(splitRegex);
  if (match && match.length >= 3) {
    return { sanad: match[1], matan: match[2] };
  }
  return { sanad: null, matan: rawText };
}
