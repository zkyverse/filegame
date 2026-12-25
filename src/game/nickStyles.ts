export type NickStyleCurrency = 'free' | 'coins' | 'idr';

export interface NickStyleDef {
  id: string;
  name: string;
  description: string;
  currency: NickStyleCurrency;
  price: number; // Coins if currency === 'coins', IDR if currency === 'idr'
  kind: 'solid' | 'gradient3';
  colors: [string] | [string, string, string];
  glowColor?: string;
}

export const NICK_STYLES: NickStyleDef[] = [
  {
    id: 'default',
    name: 'Klasik Krem',
    description: 'Warna nama bawaan Kage Climb.',
    currency: 'free',
    price: 0,
    kind: 'solid',
    colors: ['#fff9db'],
  },
  // --- Solid Colors (Coins) ---
  {
    id: 'jade',
    name: 'Giok Zamrud',
    description: 'Hijau giok tenang & bersih.',
    currency: 'coins',
    price: 180,
    kind: 'solid',
    colors: ['#63e6be'],
  },
  {
    id: 'sakura',
    name: 'Sakura Merah Muda',
    description: 'Kelopak sakura lembut elegan.',
    currency: 'coins',
    price: 220,
    kind: 'solid',
    colors: ['#ffa8d5'],
  },
  {
    id: 'amber_gold',
    name: 'Emas Senja',
    description: 'Kuning emas hangat nan tegas.',
    currency: 'coins',
    price: 280,
    kind: 'solid',
    colors: ['#ffd43b'],
  },
  {
    id: 'sky_ice',
    name: 'Biru Es',
    description: 'Biru kristal jernih & dingin.',
    currency: 'coins',
    price: 240,
    kind: 'solid',
    colors: ['#74c0fc'],
  },
  {
    id: 'crimson_rose',
    name: 'Merah Kirmizi',
    description: 'Merah berani khas pendekar.',
    currency: 'coins',
    price: 320,
    kind: 'solid',
    colors: ['#ff6b6b'],
  },
  // --- 3-Color Gradients (Coins — harder to earn) ---
  {
    id: 'grad_senja',
    name: 'Gradasi Senja',
    description: '3 warna: Merah → Jingga → Emas.',
    currency: 'coins',
    price: 750,
    kind: 'gradient3',
    colors: ['#ff6b6b', '#ffa94d', '#ffe066'],
  },
  {
    id: 'grad_samudra',
    name: 'Gradasi Samudra',
    description: '3 warna: Toska → Biru → Ungu.',
    currency: 'coins',
    price: 820,
    kind: 'gradient3',
    colors: ['#63e6be', '#4dabf7', '#9775fa'],
  },
  // --- 3-Color Gradients (Real Money via QRIS) ---
  {
    id: 'grad_royal_gold',
    name: 'Gradasi Ningrat',
    description: '3 warna eksklusif: Emas → Putih Mutiara → Champagne.',
    currency: 'idr',
    price: 10000,
    kind: 'gradient3',
    colors: ['#ffd43b', '#fff9e6', '#d4a359'],
    glowColor: 'rgba(255, 212, 59, 0.45)',
  },
  {
    id: 'grad_aurora',
    name: 'Gradasi Aurora',
    description: '3 warna eksklusif: Zamrud → Cyan → Lavender.',
    currency: 'idr',
    price: 12000,
    kind: 'gradient3',
    colors: ['#63e6be', '#74c0fc', '#e599f7'],
    glowColor: 'rgba(116, 192, 252, 0.4)',
  },
  {
    id: 'grad_imperial',
    name: 'Gradasi Kaisar',
    description: '3 warna eksklusif: Crimson → Rose Gold → Emas.',
    currency: 'idr',
    price: 15000,
    kind: 'gradient3',
    colors: ['#ff4d6d', '#ffb5a7', '#ffd166'],
    glowColor: 'rgba(255, 107, 107, 0.45)',
  },
];

export function getNickStyleDef(styleId?: string | null): NickStyleDef {
  if (!styleId) return NICK_STYLES[0];
  return NICK_STYLES.find((s) => s.id === styleId) ?? NICK_STYLES[0];
}

export function isNickStyleUnlocked(
  styleId: string,
  ownedStyles: ReadonlyArray<string>,
  isGameMaster: boolean
): boolean {
  if (styleId === 'default') return true;
  if (isGameMaster) return true;
  return ownedStyles.includes(styleId);
}

export function canAffordNickStyle(style: NickStyleDef, coins: number): boolean {
  if (style.currency === 'free') return true;
  if (style.currency === 'coins') return coins >= style.price;
  return false; // IDR items go through QRIS flow
}

export function getNickStyleInlineCss(styleId?: string | null): {
  color?: string;
  backgroundImage?: string;
  WebkitBackgroundClip?: 'text';
  backgroundClip?: 'text';
  WebkitTextFillColor?: string;
  filter?: string;
} {
  const def = getNickStyleDef(styleId);
  if (def.kind === 'gradient3') {
    const [c1, c2, c3] = def.colors;
    return {
      backgroundImage: `linear-gradient(90deg, ${c1} 0%, ${c2} 50%, ${c3} 100%)`,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
      WebkitTextFillColor: 'transparent',
      filter: def.glowColor ? `drop-shadow(0 0 6px ${def.glowColor})` : undefined,
    };
  }
  return {
    color: def.colors[0],
  };
}
