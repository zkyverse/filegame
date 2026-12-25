// Emotes / Dances definition + QRIS payment metadata

export type EmoteId = 'wave' | 'joget' | 'taunt_laugh' | 'clap' | 'bow' | 'sweat';

export const QRIS_IMAGE_URL =
  'https://i.ibb.co.com/dwznhc2d/Whats-App-Image-2026-12-25-at-14-50-14.jpg';

export interface EmoteDef {
  id: EmoteId;
  name: string;
  shortLabel: string;
  icon: string;
  priceIdr: number; // 0 = free
  durationSec: number;
  calloutText: string;
  accentColor: string;
  description: string;
}

export const EMOTES: EmoteDef[] = [
  {
    id: 'wave',
    name: 'Lambaikan Tangan',
    shortLabel: 'Sapa',
    icon: '👋',
    priceIdr: 0,
    durationSec: 2.0,
    calloutText: 'YO!',
    accentColor: '#74c0fc',
    description: 'Sapaan santai shinobi. Gratis untuk semua!',
  },
  {
    id: 'joget',
    name: 'Joget Bayangan',
    shortLabel: 'Joget',
    icon: '💃',
    priceIdr: 5000,
    durationSec: 2.8,
    calloutText: '♪ ASYIK ♪',
    accentColor: '#ffd43b',
    description: 'Goyangan ritme retro dengan nada gembira.',
  },
  {
    id: 'taunt_laugh',
    name: 'Ketawa Ngejek',
    shortLabel: 'Ngejek',
    icon: '😂',
    priceIdr: 7000,
    durationSec: 2.4,
    calloutText: 'HAHA!',
    accentColor: '#ff6b6b',
    description: 'Ejekan "HAHA!" ikonik saat unggul di duel!',
  },
  {
    id: 'clap',
    name: 'Tepuk Tangan',
    shortLabel: 'Tepuk',
    icon: '👏',
    priceIdr: 5000,
    durationSec: 2.2,
    calloutText: 'PLOK!',
    accentColor: '#63e6be',
    description: 'Apresiasi keren atau sindiran halus buat lawan.',
  },
  {
    id: 'bow',
    name: 'Hormat Ninja',
    shortLabel: 'Hormat',
    icon: '🙇',
    priceIdr: 5000,
    durationSec: 2.3,
    calloutText: 'GG!',
    accentColor: '#c084fc',
    description: 'Penghormatan ala klan kuno sebelum & sesudah duel.',
  },
  {
    id: 'sweat',
    name: 'Wajah Kaget',
    shortLabel: 'Kaget',
    icon: '😱',
    priceIdr: 5000,
    durationSec: 2.1,
    calloutText: 'HAA?!',
    accentColor: '#ff922b',
    description: 'Ekspresi kaget heboh saat momen menegangkan!',
  },
];

export function getEmoteDef(id?: string | null): EmoteDef {
  return EMOTES.find((e) => e.id === id) || EMOTES[0];
}

export function isEmoteUnlocked(
  emoteId: EmoteId | string,
  ownedEmotes: ReadonlyArray<string> | undefined | null,
  isGameMaster = false
): boolean {
  if (emoteId === 'wave') return true;
  if (isGameMaster) return true;
  if (!ownedEmotes || !Array.isArray(ownedEmotes)) return false;
  return ownedEmotes.includes(emoteId);
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'GRATIS';
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}
