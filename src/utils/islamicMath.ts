export const KAABA_LAT = 21.422487;
export const KAABA_LNG = 39.826206;
export const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/**
 * Adds minutes to an "HH:MM" (or "HH:MM (WIB)") time string with 24-hour wrap-around.
 */
export function addMinutesToTimeString(timeStr: string, minutesToAdd: number): string {
  const clean = timeStr.trim().split(/\s+/)[0];
  const parts = clean.split(':');
  if (parts.length < 2) return clean;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return clean;

  const total = ((h * 60 + m + Math.round(minutesToAdd)) % 1440 + 1440) % 1440;
  const outH = Math.floor(total / 60);
  const outM = total % 60;
  return `${String(outH).padStart(2, '0')}:${String(outM).padStart(2, '0')}`;
}

/**
 * Calculates great-circle distance in kilometers between two coordinates using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c);
}

/**
 * Calculates distance in kilometers from the given coordinates to the Ka'bah in Makkah.
 */
export function calculateDistanceToKaabaKm(lat: number, lng: number): number {
  return calculateDistanceKm(lat, lng, KAABA_LAT, KAABA_LNG);
}

/**
 * Calculates Qibla bearing in degrees clockwise from true North (0..360).
 */
export function calculateQiblaBearing(lat: number, lng: number): number {
  const phiK = toRad(KAABA_LAT);
  const lambdaK = toRad(KAABA_LNG);
  const phi = toRad(lat);
  const lambda = toRad(lng);
  const y = Math.sin(lambdaK - lambda);
  const x = Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(lambdaK - lambda);
  return ((toDeg(Math.atan2(y, x)) % 360) + 360) % 360;
}

export function formatDistanceKm(km: number): string {
  return `${km.toLocaleString('id-ID')} KM`;
}

/**
 * Returns today's date string in YYYY-MM-DD for a specific IANA timezone.
 */
export function getDateStringInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export interface StreakState {
  currentStreak: number;
  lastActiveDate: string;
  recoverableStreak: number;
  recoveryMonth: string;
  recoveryQuota: number;
}

function parseLocalDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return new Date(y, m - 1, d);
}

/**
 * Computes the next streak state for a given local date (defaults to today).
 * Uses local calendar day arithmetic to avoid UTC parsing drift.
 */
export function computeNextStreakState(state: StreakState, now: Date = new Date()): StreakState {
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let { currentStreak, lastActiveDate, recoverableStreak, recoveryMonth, recoveryQuota } = state;

  if (recoveryMonth !== currentMonthStr) {
    recoveryMonth = currentMonthStr;
    recoveryQuota = 3;
  }

  if (lastActiveDate !== todayStr) {
    if (!lastActiveDate) {
      currentStreak = 1;
    } else {
      const lastDate = parseLocalDate(lastActiveDate);
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (!lastDate) {
        currentStreak = 1;
      } else {
        const diffDays = Math.round((todayMid.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          currentStreak += 1;
        } else if (diffDays > 1) {
          if (diffDays <= 4 && currentStreak > 0) {
            recoverableStreak = currentStreak;
          } else {
            recoverableStreak = 0;
          }
          currentStreak = 1;
        }
      }
    }
    lastActiveDate = todayStr;
  }

  return {
    currentStreak,
    lastActiveDate,
    recoverableStreak,
    recoveryMonth,
    recoveryQuota,
  };
}

export function getStreakStyle(streak: number): string {
  if (streak >= 300) return "from-amber-400 via-orange-500 to-yellow-600 text-white";
  if (streak >= 200) return "from-fuchsia-500 via-purple-600 to-indigo-600 text-white";
  if (streak >= 100) return "from-cyan-500 via-sky-500 to-blue-600 text-white";
  if (streak >= 30) return "from-orange-500 via-red-500 to-rose-600 text-white";
  return "from-orange-500 via-amber-500 to-orange-600 text-white";
}

export function getStreakMeta(streak: number) {
  if (streak >= 300) return { label: "Api Emas Istiqomah", next: 365, flameOuter: "#fde047", flameMid: "#f59e0b", flameInner: "#ffffff" };
  if (streak >= 200) return { label: "Api Ungu Muhsin", next: 300, flameOuter: "#f0abfc", flameMid: "#c084fc", flameInner: "#fffbeb" };
  if (streak >= 100) return { label: "Api Biru Muttaqin", next: 200, flameOuter: "#67e8f9", flameMid: "#38bdf8", flameInner: "#ffffff" };
  if (streak >= 30) return { label: "Api Berkobar", next: 100, flameOuter: "#fb923c", flameMid: "#facc15", flameInner: "#fffbeb" };
  if (streak >= 7) return { label: "Semangat Istiqomah", next: 30, flameOuter: "#fb923c", flameMid: "#fde047", flameInner: "#ffffff" };
  return { label: "Mulai Menyalakan Api", next: 7, flameOuter: "#fed7aa", flameMid: "#fde047", flameInner: "#ffffff" };
}

/**
 * Validates URLs before passing to href/src to block dangerous schemes like javascript: or arbitrary data:.
 */
export function isSafeUrl(url: string, allowImageDataUrl = false): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (allowImageDataUrl && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCompassDirectionLabel(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
  return dirs[Math.round(normalized / 45) % 8];
}
