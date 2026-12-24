export type NinjaSkinId =
  | 'default'
  | 'ranting'
  | 'angin'
  | 'natal2026'
  | 'naga_merah'
  | 'shogun_celestial';

export type SkinRarity = 'common' | 'rare' | 'epic' | 'legend';
export type SkinCurrency = 'free' | 'coins' | 'crystals' | 'snowflakes';

export interface NinjaSkinPalette {
  suitDark: string;
  suitMid: string;
  suitRim: string;
  skin: string;
  eye: string;
  band: string;
  bandLight: string;
  belt: string;
  steel: string;
  trim: string;
  boots: string;
  scarfA: string;
  scarfB: string;
}

export interface NinjaSkinDef {
  id: NinjaSkinId;
  name: string;
  rarity: SkinRarity;
  rarityLabel: string;
  rarityColor: string;
  currency: SkinCurrency;
  price: number;
  description: string;
  yearBadge?: string;
  specialFeature?: 'antlers' | 'dragon' | 'celestial';
  palette: NinjaSkinPalette;
}

export const NINJA_SKINS: NinjaSkinDef[] = [
  {
    id: 'default',
    name: 'Shinobi Dasar',
    rarity: 'common',
    rarityLabel: 'Bawaan',
    rarityColor: '#b8a5cc',
    currency: 'free',
    price: 0,
    description: 'Seragam klasik klan bayangan.',
    palette: {
      suitDark: '#181e30',
      suitMid: '#2f3d5c',
      suitRim: '#6580ab',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#e03131',
      bandLight: '#ff6b6b',
      belt: '#e03131',
      steel: '#dce5f0',
      trim: '#d4a359',
      boots: '#e2e8f0',
      scarfA: '#e03131',
      scarfB: '#ff6b6b',
    },
  },
  {
    id: 'ranting',
    name: 'Kage Ranting',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#8ce99a',
    currency: 'coins',
    price: 250,
    description: 'Penyamaran hutan bambu rimbun.',
    palette: {
      suitDark: '#14261c',
      suitMid: '#234a31',
      suitRim: '#52b788',
      skin: '#f2c39d',
      eye: '#120a14',
      band: '#d4a359',
      bandLight: '#ffe066',
      belt: '#74c69d',
      steel: '#d8f3dc',
      trim: '#ffd43b',
      boots: '#d8f3dc',
      scarfA: '#40916c',
      scarfB: '#95d5b2',
    },
  },
  {
    id: 'angin',
    name: 'Angin Biru',
    rarity: 'rare',
    rarityLabel: 'Langka',
    rarityColor: '#74c0fc',
    currency: 'coins',
    price: 400,
    description: 'Zirah ringan secepat badai.',
    palette: {
      suitDark: '#0f213b',
      suitMid: '#1d4e89',
      suitRim: '#48cae4',
      skin: '#f2c39d',
      eye: '#0b192c',
      band: '#00b4d8',
      bandLight: '#caf0f8',
      belt: '#ffd43b',
      steel: '#e0fbfc',
      trim: '#90e0ef',
      boots: '#e0fbfc',
      scarfA: '#0096c7',
      scarfB: '#90e0ef',
    },
  },
  {
    id: 'natal2026',
    name: 'Santa Rusa',
    rarity: 'epic',
    rarityLabel: 'Epic · Event',
    rarityColor: '#63e6be',
    currency: 'snowflakes',
    price: 180,
    yearBadge: '2026',
    specialFeature: 'antlers',
    description: 'Kostum natal tanduk rusa edisi klasik 2026.',
    palette: {
      suitDark: '#6b121c',
      suitMid: '#c92a2a',
      suitRim: '#ff8787',
      skin: '#f5cfa8',
      eye: '#1c0b10',
      band: '#f8f9fa',
      bandLight: '#ffffff',
      belt: '#212529',
      steel: '#a5f3fc',
      trim: '#ffd43b',
      boots: '#f8f9fa',
      scarfA: '#f8f9fa',
      scarfB: '#ff6b6b',
    },
  },
  {
    id: 'naga_merah',
    name: 'Naga Merah',
    rarity: 'epic',
    rarityLabel: 'Epic',
    rarityColor: '#ff8787',
    currency: 'crystals',
    price: 60,
    specialFeature: 'dragon',
    description: 'Zirah sisik naga dengan mata membara.',
    palette: {
      suitDark: '#1c0b10',
      suitMid: '#4f121f',
      suitRim: '#e03131',
      skin: '#f2c39d',
      eye: '#ffd43b',
      band: '#ff922b',
      bandLight: '#fff3bf',
      belt: '#d4a359',
      steel: '#ffc078',
      trim: '#ffd43b',
      boots: '#ff8787',
      scarfA: '#d9480f',
      scarfB: '#ffd43b',
    },
  },
  {
    id: 'shogun_celestial',
    name: 'Shogun Celestial',
    rarity: 'legend',
    rarityLabel: 'Legend',
    rarityColor: '#ffd43b',
    currency: 'crystals',
    price: 150,
    specialFeature: 'celestial',
    description: 'Satu-satunya zirah emas surgawi bercahaya.',
    palette: {
      suitDark: '#1b1128',
      suitMid: '#3b2452',
      suitRim: '#ffd43b',
      skin: '#f5d2b0',
      eye: '#fff9db',
      band: '#f59f00',
      bandLight: '#fff9db',
      belt: '#ffd43b',
      steel: '#fff3bf',
      trim: '#ffe066',
      boots: '#ffd43b',
      scarfA: '#f59f00',
      scarfB: '#fff9db',
    },
  },
];

export const CURRENCY_LABELS: Record<SkinCurrency, string> = {
  free: 'Gratis',
  coins: 'Koin',
  crystals: 'Crystal',
  snowflakes: 'Salju ❄',
};

export function getNinjaSkin(skinId?: string | null): NinjaSkinDef {
  return NINJA_SKINS.find((s) => s.id === skinId) || NINJA_SKINS[0];
}

export function isSkinUnlocked(
  skinId: NinjaSkinId,
  ownedSkins: ReadonlyArray<string>,
  isGameMaster: boolean
): boolean {
  if (skinId === 'default') return true;
  if (isGameMaster) return true;
  return ownedSkins.includes(skinId);
}

export function canAffordSkin(
  skin: NinjaSkinDef,
  wallet: { coins: number; crystals: number; snowflakes: number }
): boolean {
  if (skin.currency === 'free') return true;
  if (skin.currency === 'coins') return wallet.coins >= skin.price;
  if (skin.currency === 'crystals') return wallet.crystals >= skin.price;
  if (skin.currency === 'snowflakes') return wallet.snowflakes >= skin.price;
  return false;
}
