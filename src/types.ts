export interface Surah {
  id: number;
  name: string;
  meaning: string;
  type: 'Makkiyah' | 'Madaniyah';
  arabic: string;
  verses: number;
}

export interface PrayerItem {
  id: number;
  category: 'harian' | 'sholat' | 'jenazah';
  name: string;
  arab: string;
  arti: string;
}

export interface CityLocation {
  name: string;
  lat: number;
  lng: number;
  zone: string;
}

export interface HadithBook {
  id: string;
  fawazId: string | null;
  vercelId: string | null;
  name: string;
  count: number;
}

export interface AsmaulHusnaItem {
  i: number;
  a: string;
  l: string;
  id: string;
  en: string;
}

export type QuranReadMode = 'terjemahan' | 'mushaf';

export type KiblatTheme = 'kabah' | 'desert' | 'space';

export interface LastReadState {
  id: number;
  name: string;
  verse: number;
  juz?: number;
  mode?: QuranReadMode;
}

export interface SurahAyat {
  nomorAyat: number;
  teksArab: string;
  teksLatin?: string;
  teksIndonesia: string;
}

export interface SurahDetailApi {
  nomor: number;
  namaLatin: string;
  arti: string;
  tempatTurun: string;
  jumlahAyat: number;
  ayat: SurahAyat[];
}

export interface HadithGrade {
  name?: string;
  grade: string;
}

export interface HadithRecord {
  number: number;
  id: string;
  arab: string;
  section: string;
  grades: HadithGrade[];
  sourceLabel: string;
}

export interface TasbihState {
  preset: TasbihPresetKey;
  target: number; // 33 | 99 | 0 (bebas)
  count: number;
  total: number;
}

export type TasbihPresetKey =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'istighfar'
  | 'tahlil'
  | 'shalawat';

export type MainTab = 'tracker' | 'baca' | 'sholat' | 'favorit' | 'profil';
export type BacaTab = 'quran' | 'hadits' | 'asmaul';
export type TrackerTab = 'quran' | 'doa';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}
