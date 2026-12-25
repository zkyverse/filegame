import { BiomeId, BranchStyle, Side } from './types';
import { NinjaSkinId, SkinAuraId, SkinFaceId, SkinHeadgearId, SkinParts, SkinScarfId, getNinjaSkin } from './skins';
import type { SeasonalThemeId } from './events';
import { EmoteId, getEmoteDef } from './emotes';

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunCore: string;
  sunRim: string;
  cloud: string;
  mountainFar: string;
  mountainNear: string;
  bambooFar: string;
  bambooNear: string;
  barkBase: string;
  barkMid: string;
  barkDark: string;
  barkHighlight: string;
  barkMoss: string;
  leafDark: string;
  leafMid: string;
  leafLight: string;
  earthDark: string;
  earthMid: string;
  petal: string;
  star: string;
  fog: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  dusk: {
    skyTop: '#231633',
    skyMid: '#682b46',
    skyBottom: '#d97745',
    sunCore: '#ffe8a8',
    sunRim: '#f4a259',
    cloud: '#9e4756',
    mountainFar: '#3d1e3b',
    mountainNear: '#27172e',
    bambooFar: '#331d36',
    bambooNear: '#191021',
    barkBase: '#633c2a',
    barkMid: '#4a2b1e',
    barkDark: '#26140f',
    barkHighlight: '#915b3f',
    barkMoss: '#4a7542',
    leafDark: '#1c3d2a',
    leafMid: '#367042',
    leafLight: '#72b058',
    earthDark: '#1c121e',
    earthMid: '#2e1e26',
    petal: '#f8b4c4',
    star: '#ffe9b8',
    fog: 'rgba(217, 119, 69, 0.14)',
  },
  moonlit: {
    skyTop: '#0d152a',
    skyMid: '#182b4d',
    skyBottom: '#2d4f6e',
    sunCore: '#e8f5e9',
    sunRim: '#84c7ae',
    cloud: '#213a5e',
    mountainFar: '#162440',
    mountainNear: '#101a30',
    bambooFar: '#13273d',
    bambooNear: '#0b1726',
    barkBase: '#4c383d',
    barkMid: '#36272d',
    barkDark: '#1a1318',
    barkHighlight: '#755a5e',
    barkMoss: '#3a7865',
    leafDark: '#123836',
    leafMid: '#246b5f',
    leafLight: '#5ec29f',
    earthDark: '#0f1624',
    earthMid: '#192638',
    petal: '#b8f0dc',
    star: '#e2f4ff',
    fog: 'rgba(72, 138, 150, 0.12)',
  },
  crimson: {
    skyTop: '#160812',
    skyMid: '#3d0f22',
    skyBottom: '#8c1d32',
    sunCore: '#ff7070',
    sunRim: '#cc2941',
    cloud: '#5e1428',
    mountainFar: '#2b0b18',
    mountainNear: '#1a0710',
    bambooFar: '#260a16',
    bambooNear: '#14050c',
    barkBase: '#422426',
    barkMid: '#30191b',
    barkDark: '#170a0c',
    barkHighlight: '#703f41',
    barkMoss: '#752531',
    leafDark: '#47101f',
    leafMid: '#8f2138',
    leafLight: '#e05261',
    earthDark: '#14070d',
    earthMid: '#260d18',
    petal: '#ff9482',
    star: '#ffc9c9',
    fog: 'rgba(186, 38, 62, 0.16)',
  },
};

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draws the grounded full-width forest floor, mossy tree roots, and a retro stone lantern (toro).
 */
export function drawForestGround(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  baseY: number,
  trunkW: number,
  palette: BiomePalette,
  time: number
): void {
  if (baseY > h + 40) return;

  // Full-width dark earth foundation
  px(ctx, 0, baseY + 6, w, h - baseY + 20, palette.earthDark);
  px(ctx, 0, baseY + 12, w, 12, palette.earthMid);

  // Full-width layered retro grass turf strip
  px(ctx, 0, baseY + 2, w, 8, palette.leafDark);
  px(ctx, 0, baseY + 2, w, 4, palette.leafMid);

  // Stepped pixel grass blade tufts across the ground
  for (let gx = 4; gx < w; gx += 14) {
    const tuftH = ((gx * 7) % 3) + 2;
    px(ctx, gx, baseY + 2 - tuftH, 4, tuftH, gx % 28 === 0 ? palette.leafLight : palette.leafMid);
    px(ctx, gx + 4, baseY + 2 - Math.max(1, tuftH - 1), 2, tuftH, palette.leafDark);
  }

  // Spread organic stepped tree roots left and right
  const halfT = Math.round(trunkW / 2);
  // Left root slope
  px(ctx, centerX - halfT - 8, baseY - 12, 9, 16, palette.barkDark);
  px(ctx, centerX - halfT - 6, baseY - 10, 8, 13, palette.barkBase);
  px(ctx, centerX - halfT - 16, baseY - 3, 12, 9, palette.barkDark);
  px(ctx, centerX - halfT - 14, baseY - 1, 10, 6, palette.barkBase);
  px(ctx, centerX - halfT - 22, baseY + 1, 10, 6, palette.barkDark);
  px(ctx, centerX - halfT - 20, baseY + 2, 8, 4, palette.barkHighlight);

  // Right root slope
  px(ctx, centerX + halfT - 1, baseY - 12, 9, 16, palette.barkDark);
  px(ctx, centerX + halfT - 2, baseY - 10, 7, 13, palette.barkMid);
  px(ctx, centerX + halfT + 4, baseY - 3, 12, 9, palette.barkDark);
  px(ctx, centerX + halfT + 4, baseY - 1, 9, 6, palette.barkBase);
  px(ctx, centerX + halfT + 12, baseY + 1, 10, 6, palette.barkDark);
  px(ctx, centerX + halfT + 12, baseY + 2, 7, 4, palette.barkMid);

  // Small moss pillows nestled on roots
  px(ctx, centerX - halfT - 12, baseY - 2, 6, 2, palette.barkMoss);
  px(ctx, centerX + halfT + 7, baseY - 2, 5, 2, palette.barkMoss);

  // Retro stone garden lantern (toro) to the right of the tree base
  const lx = centerX + halfT + 44;
  if (lx < w - 24) {
    const flicker = Math.sin(time * 7) > -0.2;
    // Glow aura
    ctx.fillStyle = flicker ? 'rgba(255, 210, 110, 0.2)' : 'rgba(255, 180, 90, 0.14)';
    ctx.fillRect(lx - 6, baseY - 26, 24, 18);
    // Pedestal & column
    px(ctx, lx, baseY - 2, 12, 5, '#464152');
    px(ctx, lx + 3, baseY - 12, 6, 10, '#5c566b');
    px(ctx, lx + 4, baseY - 12, 2, 10, '#787187');
    // Firebox
    px(ctx, lx + 1, baseY - 20, 10, 8, '#3d3847');
    px(ctx, lx + 3, baseY - 18, 6, 4, flicker ? '#ffe066' : '#ff922b');
    // Curved stone roof
    px(ctx, lx - 3, baseY - 23, 18, 3, '#5c566b');
    px(ctx, lx, baseY - 26, 12, 3, '#787187');
    px(ctx, lx + 4, baseY - 28, 4, 2, '#918aa1');
  }

  // Mini crimson wooden torii gate silhouette on the far left meadow
  const tx = centerX - halfT - 64;
  if (tx > 18) {
    px(ctx, tx - 14, baseY - 28, 4, 30, '#6e1d26');
    px(ctx, tx + 10, baseY - 28, 4, 30, '#6e1d26');
    px(ctx, tx - 18, baseY - 24, 36, 3, '#8f2530');
    px(ctx, tx - 21, baseY - 30, 42, 4, '#24141d');
    px(ctx, tx - 19, baseY - 28, 38, 3, '#b82e3b');
  }
}

/**
 * Draws a crisp retro pixel-art trunk segment centered at centerX.
 */
export function drawTrunkSegment(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  trunkW: number,
  segH: number,
  variant: number,
  palette: BiomePalette,
  segIndex: number
): void {
  const left = Math.round(centerX - trunkW / 2);
  px(ctx, left, topY, trunkW, segH + 1, palette.barkBase);
  // Warm rim highlight on left edge
  px(ctx, left + 2, topY, 3, segH + 1, palette.barkHighlight);
  px(ctx, left + 5, topY, 2, segH + 1, palette.barkMid);
  // Subtle ridge shading
  px(ctx, left + Math.floor(trunkW * 0.46), topY, 3, segH + 1, palette.barkMid);
  px(ctx, left + trunkW - 6, topY, 4, segH + 1, palette.barkMid);
  // Crisp outer ink borders
  px(ctx, left, topY, 2, segH + 1, palette.barkDark);
  px(ctx, left + trunkW - 2, topY, 2, segH + 1, palette.barkDark);

  // Horizontal knot ring every 3 segments
  if (segIndex % 3 === 0 && segIndex > 0) {
    px(ctx, left - 1, topY + segH - 4, trunkW + 2, 2, palette.barkDark);
    px(ctx, left + 2, topY + segH - 2, trunkW - 4, 1, palette.barkHighlight);
  }

  // Bark texture details
  const v = variant % 4;
  if (v === 0) {
    px(ctx, left + 9, topY + 6, 2, 10, palette.barkDark);
    px(ctx, left + 19, topY + 18, 2, 8, palette.barkDark);
    px(ctx, left + 11, topY + 24, 3, 2, palette.barkHighlight);
  } else if (v === 1) {
    px(ctx, left + 13, topY + 4, 2, 12, palette.barkDark);
    px(ctx, left + 7, topY + 20, 2, 9, palette.barkDark);
    px(ctx, left + 2, topY + 12, 4, 3, palette.barkMoss);
  } else if (v === 2) {
    px(ctx, left + 21, topY + 7, 2, 11, palette.barkDark);
    px(ctx, left + 10, topY + 14, 2, 11, palette.barkDark);
    px(ctx, left + 15, topY + 6, 3, 2, palette.barkHighlight);
  } else {
    px(ctx, left + 8, topY + 8, 2, 7, palette.barkDark);
    px(ctx, left + 17, topY + 22, 2, 9, palette.barkDark);
    px(ctx, left + trunkW - 6, topY + 10, 4, 3, palette.barkMoss);
  }
}

/**
 * Draws a highly readable retro wooden branch extending left or right from the trunk.
 */
export function drawBranch(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  trunkW: number,
  segH: number,
  side: Side,
  style: BranchStyle,
  palette: BiomePalette,
  time: number,
  dangerProximity: number
): void {
  const dir = side === 'left' ? -1 : 1;
  const attachX = Math.round(centerX + dir * (trunkW / 2 - 1));
  const branchLen = 48;
  const branchY = Math.round(topY + segH * 0.44);
  const sway = Math.round(Math.sin(time * (2.6 + dangerProximity * 5) + topY * 0.05) * (dangerProximity > 0.6 ? 1.2 : 0.4));

  const drawRect = (offsetX: number, offsetY: number, w: number, h: number, color: string) => {
    const x = dir === 1 ? attachX + offsetX : attachX - offsetX - w;
    px(ctx, x, branchY + offsetY + (offsetX > 16 ? sway : 0), w, h, color);
  };

  // Danger telegraph pulse glow when directly above the player
  if (dangerProximity > 0.8) {
    const pulse = 0.28 + 0.28 * Math.sin(time * 16);
    drawRect(-1, -4, branchLen + 4, 15, `rgba(255, 84, 84, ${pulse.toFixed(2)})`);
  }

  // Thick gnarled wooden root connecting to trunk
  drawRect(-2, -3, 12, 13, '#170d0c');
  drawRect(-2, -1, 10, 9, palette.barkBase);
  drawRect(-2, -1, 10, 2, palette.barkHighlight);

  // Main horizontal branch limb
  drawRect(8, -2, branchLen - 8, 10, '#170d0c');
  drawRect(8, 0, branchLen - 9, 6, style === 'thorn' ? '#421a26' : palette.barkBase);
  drawRect(8, 0, branchLen - 11, 2, style === 'thorn' ? '#853348' : palette.barkHighlight);
  drawRect(8, 4, branchLen - 9, 2, palette.barkDark);

  // Tapered end crook
  drawRect(branchLen - 4, -5, 7, 7, '#170d0c');
  drawRect(branchLen - 3, -3, 5, 4, style === 'thorn' ? '#632232' : palette.barkBase);

  if (style === 'thorn') {
    for (let sx = 12; sx <= 38; sx += 10) {
      drawRect(sx, -5, 3, 4, '#170d0c');
      drawRect(sx + 1, -4, 1, 3, '#ff6b7a');
      drawRect(sx + 4, 7, 3, 4, '#170d0c');
      drawRect(sx + 5, 7, 1, 3, '#d94c5b');
    }
  } else {
    // Lush layered retro leaf canopy
    drawRect(14, -9, 18, 9, palette.leafDark);
    drawRect(16, -11, 14, 7, palette.leafMid);
    drawRect(19, -11, 8, 3, palette.leafLight);

    drawRect(31, -13, 20, 11, palette.leafDark);
    drawRect(33, -15, 16, 8, palette.leafMid);
    drawRect(36, -15, 9, 3, palette.leafLight);

    drawRect(22, 6, 3, 4, palette.barkDark);
    drawRect(24, 9, 6, 3, palette.leafDark);
  }

  // Hanging glowing paper lantern on 'lantern' branches
  if (style === 'lantern') {
    const lx = 34;
    const swing = Math.round(Math.sin(time * 3.2 + topY * 0.1) * 1.2);
    const actualX = dir === 1 ? attachX + lx + swing : attachX - lx - 8 + swing;
    const ly = branchY + 8 + sway;

    ctx.fillStyle = 'rgba(255, 198, 92, 0.24)';
    ctx.fillRect(Math.round(actualX - 4), Math.round(ly + 1), 16, 16);

    px(ctx, actualX + 3, branchY + 6 + sway, 2, 3, '#1a1010');
    px(ctx, actualX + 1, ly, 6, 2, '#1f1112');
    px(ctx, actualX + 1, ly + 11, 6, 2, '#1f1112');
    px(ctx, actualX, ly + 2, 8, 9, '#d93829');
    px(ctx, actualX + 1, ly + 3, 6, 7, '#ff7b3b');
    px(ctx, actualX + 2, ly + 4, 4, 4, '#ffe58f');
    px(ctx, actualX, ly + 6, 8, 1, '#9e1f1f');
  }
}

/**
 * Draws a crisp pixel-art directional chevron arrow indicating safe side on opening climbs.
 */
export function drawPixelArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  side: Side
): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const dir = side === 'left' ? -1 : 1;

  // Dark outline
  px(ctx, x - 3, y - 5, 6, 10, '#120b1c');
  if (dir === -1) {
    px(ctx, x + 1, y - 4, 2, 8, '#ffe066');
    px(ctx, x - 1, y - 3, 2, 6, '#ffe066');
    px(ctx, x - 3, y - 2, 2, 4, '#ffd43b');
    px(ctx, x - 5, y - 1, 2, 2, '#fff9db');
  } else {
    px(ctx, x - 3, y - 4, 2, 8, '#ffe066');
    px(ctx, x - 1, y - 3, 2, 6, '#ffe066');
    px(ctx, x + 1, y - 2, 2, 4, '#ffd43b');
    px(ctx, x + 3, y - 1, 2, 2, '#fff9db');
  }
}

/**
 * Draws spinning retro pixel stars above a stunned ninja's head (Duel Kembar 1s stun).
 */
export function drawDizzyStars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number
): void {
  const starCount = 3;
  for (let i = 0; i < starCount; i++) {
    const angle = time * 8 + (i * Math.PI * 2) / starCount;
    const sx = Math.round(cx + Math.cos(angle) * 14);
    const sy = Math.round(cy + Math.sin(angle) * 4.5);
    const bright = Math.sin(angle) > -0.2;

    // 4-point pixel star
    px(ctx, sx - 1, sy - 3, 2, 6, '#120b1c');
    px(ctx, sx - 3, sy - 1, 6, 2, '#120b1c');
    px(ctx, sx, sy - 2, 1, 5, bright ? '#fff9db' : '#ffd43b');
    px(ctx, sx - 2, sy, 5, 1, bright ? '#fff9db' : '#ffd43b');
    px(ctx, sx - 1, sy - 1, 2, 2, bright ? '#ffe066' : '#f59f00');
  }
}

/**
 * Draws the crimson summit finish torii gate banner at targetHeight (Kilat Puncak / Duel Kembar).
 */
export function drawSummitBanner(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number
): void {
  const cx = Math.round(centerX);
  const topY = Math.round(y);
  // Wide finish torii beam
  px(ctx, cx - 54, topY - 4, 108, 6, '#170a0d');
  px(ctx, cx - 52, topY - 2, 104, 4, '#d93829');
  px(ctx, cx - 58, topY - 8, 116, 5, '#170a0d');
  px(ctx, cx - 56, topY - 6, 112, 3, '#ffd43b');
  // Checkered retro finish ribbon
  for (let i = -40; i < 40; i += 8) {
    px(ctx, cx + i, topY + 2, 4, 4, '#fff9e6');
    px(ctx, cx + i + 4, topY + 2, 4, 4, '#181024');
    px(ctx, cx + i, topY + 6, 4, 4, '#181024');
    px(ctx, cx + i + 4, topY + 6, 4, 4, '#fff9e6');
  }
}

/**
 * Draws a gleaming pixel-art gold shuriken/coin pickup on a safe lane.
 */
export function drawGoldCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);
  const spin = Math.floor(time * 7) % 4;

  ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
  ctx.fillRect(cx - 8, cy - 8, 16, 16);

  if (spin === 0 || spin === 2) {
    px(ctx, cx - 2, cy - 7, 4, 14, '#703d0c');
    px(ctx, cx - 7, cy - 2, 14, 4, '#703d0c');
    px(ctx, cx - 1, cy - 6, 2, 12, '#ffd43b');
    px(ctx, cx - 6, cy - 1, 12, 2, '#ffd43b');
    px(ctx, cx - 3, cy - 3, 6, 6, '#f59f00');
    px(ctx, cx - 1, cy - 1, 2, 2, '#fff9db');
  } else {
    px(ctx, cx - 5, cy - 5, 10, 10, '#703d0c');
    px(ctx, cx - 4, cy - 4, 8, 8, '#f59f00');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
    px(ctx, cx - 1, cy - 1, 2, 2, '#fff9db');
  }
}

/**
 * Draws a gleaming retro pixel-art cyan/emerald hourglass (+2.5s time bonus in Kilat Puncak).
 */
export function drawTimeBonusPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 6 + y * 0.04) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  // Soft mint glow
  ctx.fillStyle = 'rgba(94, 234, 212, 0.28)';
  ctx.fillRect(cx - 8, cy - 9, 16, 18);

  // Top & bottom wooden frame caps
  px(ctx, cx - 6, cy - 8, 12, 3, '#120b1c');
  px(ctx, cx - 5, cy - 7, 10, 2, '#ffd43b');
  px(ctx, cx - 6, cy + 5, 12, 3, '#120b1c');
  px(ctx, cx - 5, cy + 5, 10, 2, '#ffd43b');

  // Hourglass glass body
  px(ctx, cx - 5, cy - 5, 10, 4, '#120b1c');
  px(ctx, cx - 4, cy - 5, 8, 3, '#5eead4');
  px(ctx, cx - 3, cy - 2, 6, 4, '#120b1c');
  px(ctx, cx - 2, cy - 2, 4, 4, '#99f6e4');
  px(ctx, cx - 5, cy + 1, 10, 4, '#120b1c');
  px(ctx, cx - 4, cy + 2, 8, 3, '#2dd4bf');

  // Falling sparkle grain
  px(ctx, cx, cy - 1, 1, 3, '#ffffff');
}

/**
 * Draws a crisp retro pixel-art snowflake pickup (Snow Event currency).
 */
export function drawSnowflakePickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 4.5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  // Soft icy glow
  ctx.fillStyle = 'rgba(165, 243, 252, 0.25)';
  ctx.fillRect(cx - 8, cy - 8, 16, 16);

  // Dark contrast outline cross
  px(ctx, cx - 2, cy - 7, 4, 14, '#0c2238');
  px(ctx, cx - 7, cy - 2, 14, 4, '#0c2238');
  px(ctx, cx - 5, cy - 5, 10, 10, '#0c2238');

  // Crystal arms
  px(ctx, cx - 1, cy - 6, 2, 12, '#74c0fc');
  px(ctx, cx - 6, cy - 1, 12, 2, '#74c0fc');
  px(ctx, cx - 4, cy - 4, 2, 2, '#d0ebff');
  px(ctx, cx + 2, cy - 4, 2, 2, '#d0ebff');
  px(ctx, cx - 4, cy + 2, 2, 2, '#d0ebff');
  px(ctx, cx + 2, cy + 2, 2, 2, '#d0ebff');
  px(ctx, cx - 2, cy - 2, 4, 4, '#ffffff');
}

/**
 * Lightweight pixel snowfall overlay capped at 28 simple rects for silky mobile FPS.
 */
export function drawSnowfall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  // Subtle crisp winter frost wash
  ctx.fillStyle = 'rgba(208, 235, 255, 0.06)';
  ctx.fillRect(0, 0, w, h);

  const count = 28;
  for (let i = 0; i < count; i++) {
    const speedY = 18 + (i % 5) * 6;
    const speedX = -6 + (i % 3) * 4;
    const sz = i % 4 === 0 ? 3 : 2;
    const baseX = (i * 53 + 17) % w;
    const baseY = (i * 37 + 11) % h;
    const sway = Math.sin(time * 1.8 + i * 0.9) * 8;
    const fx = ((baseX + time * speedX + sway) % w + w) % w;
    const fy = ((baseY + time * speedY) % h + h) % h;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#d0ebff';
    ctx.fillRect(Math.round(fx), Math.round(fy), sz, sz);
  }
}

/**
 * Lightweight seasonal atmosphere overlay capped at ~24 simple rects for smooth mobile FPS.
 */
export function drawSeasonalAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  theme: SeasonalThemeId
): void {
  if (theme === 'none') return;
  if (theme === 'snow') {
    drawSnowfall(ctx, w, h, time);
    return;
  }

  const count = 18;
  for (let i = 0; i < count; i++) {
    const speedY = 14 + (i % 4) * 5;
    const speedX = -5 + (i % 3) * 4;
    const baseX = (i * 61 + 23) % w;
    const baseY = (i * 43 + 17) % h;
    const sway = Math.sin(time * 1.6 + i * 1.1) * 7;
    const fx = Math.round(((baseX + time * speedX + sway) % w + w) % w);
    const fy = Math.round(((baseY + time * speedY) % h + h) % h);

    if (theme === 'ketupat') {
      // Tiny emerald-gold ketupat diamond
      px(ctx, fx - 1, fy - 2, 3, 5, '#123828');
      px(ctx, fx - 2, fy - 1, 5, 3, '#20c997');
      px(ctx, fx, fy - 1, 1, 3, '#ffd43b');
    } else if (theme === 'angpao') {
      // Mini crimson & gold angpao packet
      px(ctx, fx - 2, fy - 3, 4, 6, '#e03131');
      px(ctx, fx - 2, fy - 1, 4, 1, '#ffd43b');
    } else if (theme === 'lentera') {
      // Warm drifting golden lantern dot
      ctx.fillStyle = 'rgba(255, 212, 59, 0.25)';
      ctx.fillRect(fx - 3, fy - 3, 6, 6);
      px(ctx, fx - 1, fy - 2, 3, 4, '#ff922b');
      px(ctx, fx, fy - 1, 1, 2, '#fff9db');
    } else if (theme === 'merdeka') {
      // Red/white fluttering confetti
      px(ctx, fx, fy, 3, 2, i % 2 === 0 ? '#e03131' : '#f8f9fa');
    }
  }
}

/**
 * Draws the pickup matching the active seasonal event (Snowflake / Ketupat / Angpao / Lentera / Merdeka).
 */
export function drawSeasonalPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  theme: SeasonalThemeId
): void {
  if (theme === 'snow' || theme === 'none') {
    drawSnowflakePickup(ctx, x, y, time);
    return;
  }
  const bob = Math.round(Math.sin(time * 4.5 + y * 0.05) * 2);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);

  if (theme === 'ketupat') {
    ctx.fillStyle = 'rgba(99, 230, 190, 0.24)';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
    px(ctx, cx - 2, cy - 7, 4, 14, '#0b2e1e');
    px(ctx, cx - 6, cy - 3, 12, 6, '#0b2e1e');
    px(ctx, cx - 1, cy - 6, 2, 12, '#63e6be');
    px(ctx, cx - 5, cy - 2, 10, 4, '#20c997');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
    px(ctx, cx, cy - 1, 1, 2, '#fff9db');
  } else if (theme === 'angpao') {
    ctx.fillStyle = 'rgba(255, 107, 107, 0.24)';
    ctx.fillRect(cx - 8, cy - 9, 16, 18);
    px(ctx, cx - 5, cy - 7, 10, 14, '#1c0b10');
    px(ctx, cx - 4, cy - 6, 8, 12, '#e03131');
    px(ctx, cx - 4, cy - 2, 8, 2, '#ffd43b');
    px(ctx, cx - 1, cy - 3, 2, 4, '#fff9db');
  } else if (theme === 'lentera') {
    ctx.fillStyle = 'rgba(255, 212, 59, 0.26)';
    ctx.fillRect(cx - 8, cy - 9, 16, 18);
    px(ctx, cx - 3, cy - 7, 6, 2, '#1c0b10');
    px(ctx, cx - 5, cy - 5, 10, 10, '#d9480f');
    px(ctx, cx - 4, cy - 4, 8, 8, '#ff922b');
    px(ctx, cx - 2, cy - 2, 4, 4, '#fff9db');
    px(ctx, cx - 3, cy + 5, 6, 2, '#ffd43b');
  } else {
    // Merdeka red/white/gold star
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
    px(ctx, cx - 2, cy - 7, 4, 14, '#1c0b10');
    px(ctx, cx - 7, cy - 2, 14, 4, '#1c0b10');
    px(ctx, cx - 1, cy - 6, 2, 12, '#e03131');
    px(ctx, cx - 6, cy - 1, 12, 2, '#f8f9fa');
    px(ctx, cx - 2, cy - 2, 4, 4, '#ffd43b');
  }
}

/**
 * Draws a crisp glowing cyan-violet Soul Orb pickup used during GM Soul Events.
 */
export function drawSoulPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.round(Math.sin(time * 5.2 + y * 0.05) * 2.5);
  const cx = Math.round(x);
  const cy = Math.round(y + bob);
  const pulse = 0.2 + 0.08 * Math.sin(time * 7);

  ctx.fillStyle = `rgba(102, 217, 232, ${pulse.toFixed(2)})`;
  ctx.fillRect(cx - 9, cy - 9, 18, 18);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
  ctx.fillRect(cx - 7, cy - 11, 14, 22);

  // Flame tip & dark outline
  px(ctx, cx - 2, cy - 9, 4, 3, '#120b1c');
  px(ctx, cx - 1, cy - 8, 2, 2, '#c084fc');
  px(ctx, cx - 5, cy - 6, 10, 11, '#120b1c');
  px(ctx, cx - 6, cy - 4, 12, 7, '#120b1c');
  // Core spectral body
  px(ctx, cx - 4, cy - 5, 8, 9, '#22b8cf');
  px(ctx, cx - 5, cy - 3, 10, 5, '#66d9e8');
  px(ctx, cx - 3, cy - 4, 6, 5, '#e3fafc');
  // Cute tiny spirit eyes
  px(ctx, cx - 3, cy - 1, 2, 2, '#102a43');
  px(ctx, cx + 1, cy - 1, 2, 2, '#102a43');
  // Floating tail wisps
  const wag = Math.sin(time * 9) > 0 ? 1 : -1;
  px(ctx, cx - 4 + wag, cy + 4, 2, 2, '#c084fc');
  px(ctx, cx + 2 - wag, cy + 4, 2, 2, '#66d9e8');
}

/**
 * Lightweight drifting spirit wisps rendered during active GM Soul Events.
 */
export function drawSoulAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  const count = 14;
  for (let i = 0; i < count; i++) {
    const speedY = 12 + (i % 3) * 5;
    const baseX = (i * 67 + 19) % w;
    const baseY = (i * 53 + 11) % h;
    const sway = Math.sin(time * 1.9 + i * 1.4) * 8;
    const fx = Math.round(((baseX + sway) % w + w) % w);
    const fy = Math.round(((baseY - time * speedY) % h + h) % h);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(102, 217, 232, 0.24)' : 'rgba(192, 132, 252, 0.24)';
    ctx.fillRect(fx - 2, fy - 2, 5, 5);
    px(ctx, fx, fy - 1, 2, 2, i % 2 === 0 ? '#e3fafc' : '#f3d9fa');
  }
}

/**
 * Draws a playful pixel-art callout bubble above a ninja performing an emote.
 */
export function drawEmoteOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  emoteId: EmoteId,
  progress: number,
  time: number
): void {
  const def = getEmoteDef(emoteId);
  const floatY = Math.round(cy - 6 - Math.sin(progress * Math.PI) * 5);
  const x = Math.round(cx);
  const text = def.calloutText;

  ctx.save();
  if (emoteId === 'sweat') {
    // Shocked starburst lines & exclamation mark (no water droplets!)
    const flash = Math.sin(time * 24) > 0;
    const burstColor = flash ? '#ffd43b' : '#ff922b';
    px(ctx, x - 14, floatY + 1, 4, 2, burstColor);
    px(ctx, x - 12, floatY - 3, 3, 2, '#fff9db');
    px(ctx, x + 10, floatY + 1, 4, 2, burstColor);
    px(ctx, x + 9, floatY - 3, 3, 2, '#fff9db');
  } else if (emoteId === 'joget') {
    // Floating musical pixel notes
    const n1y = Math.round(floatY - Math.sin(time * 8) * 3);
    px(ctx, x - 14, n1y, 2, 6, '#ffd43b');
    px(ctx, x - 16, n1y + 4, 3, 2, '#ffd43b');
    px(ctx, x + 12, n1y - 2, 2, 6, '#63e6be');
    px(ctx, x + 10, n1y + 2, 3, 2, '#63e6be');
  } else if (emoteId === 'clap') {
    const burst = Math.sin(time * 22) > 0;
    if (burst) {
      px(ctx, x - 14, floatY + 2, 4, 2, '#ffe066');
      px(ctx, x + 10, floatY + 2, 4, 2, '#ffe066');
    }
  }

  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const metrics = ctx.measureText(text);
  const bw = Math.ceil(metrics.width) + 8;
  const bh = 11;
  const bx = Math.round(x - bw / 2);
  const by = Math.round(floatY - bh / 2);

  ctx.fillStyle = 'rgba(13, 8, 22, 0.92)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = def.accentColor;
  ctx.fillRect(bx, by, bw, 1);
  ctx.fillRect(bx, by + bh - 1, bw, 1);
  ctx.fillRect(bx, by, 1, bh);
  ctx.fillRect(bx + bw - 1, by, 1, bh);
  // Little tail
  ctx.fillRect(x - 1, by + bh, 2, 2);

  ctx.fillStyle = def.accentColor;
  ctx.fillText(text, x, floatY + 0.5);
  ctx.restore();
}

function resolveSkinParts(skinDef: ReturnType<typeof getNinjaSkin>): SkinParts {
  if (skinDef.parts) return skinDef.parts;
  if (skinDef.specialFeature === 'antlers') {
    return { headgear: 'antlers', face: 'santa_beard', scarf: 'cape', aura: 'snow' };
  }
  if (skinDef.specialFeature === 'dragon') {
    return { headgear: 'crown', face: 'glow_eyes', scarf: 'wings', aura: 'fire' };
  }
  if (skinDef.specialFeature === 'celestial') {
    return { headgear: 'crown', face: 'gold_mask', scarf: 'wings', aura: 'moon_purple' };
  }
  return { headgear: 'none', face: 'classic', scarf: 'long', aura: 'none' };
}

function drawSkinAura(
  ctx: CanvasRenderingContext2D,
  aura: SkinAuraId,
  offsetY: number,
  time: number
): void {
  if (aura === 'none') return;
  const pulse = 0.14 + 0.08 * Math.sin(time * 5.2);
  if (aura === 'fire') {
    ctx.fillStyle = `rgba(255, 107, 43, ${pulse.toFixed(2)})`;
    ctx.fillRect(-11, -15 + offsetY, 22, 32);
    const sparkY = -12 + offsetY - Math.round((time * 18) % 8);
    px(ctx, -9, sparkY, 2, 2, '#ffd43b');
    px(ctx, 7, sparkY + 3, 2, 2, '#ff6b6b');
  } else if (aura === 'snow') {
    ctx.fillStyle = `rgba(165, 243, 252, ${pulse.toFixed(2)})`;
    ctx.fillRect(-10, -14 + offsetY, 20, 30);
    const dy = Math.round((time * 12) % 10);
    px(ctx, -10, -12 + dy + offsetY, 2, 2, '#e7f5ff');
    px(ctx, 8, -4 + ((dy + 5) % 10) + offsetY, 2, 2, '#a5d8ff');
  } else if (aura === 'lantern_gold') {
    ctx.fillStyle = `rgba(255, 212, 59, ${pulse.toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    px(ctx, -10, -12 + offsetY + Math.round(Math.sin(time * 4) * 2), 2, 2, '#fff9db');
    px(ctx, 9, -8 + offsetY + Math.round(Math.cos(time * 4) * 2), 2, 2, '#ffd43b');
  } else if (aura === 'moon_purple') {
    ctx.fillStyle = `rgba(177, 151, 252, ${(pulse + 0.04).toFixed(2)})`;
    ctx.fillRect(-12, -17 + offsetY, 24, 35);
    px(ctx, -10, -14 + offsetY, 2, 2, '#ffd43b');
    px(ctx, 8, -11 + offsetY, 2, 2, '#e5dbff');
  } else if (aura === 'merdeka') {
    ctx.fillStyle = `rgba(224, 49, 49, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, -14 + offsetY, 22, 16);
    ctx.fillStyle = `rgba(248, 249, 250, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, 2 + offsetY, 22, 14);
  } else if (aura === 'soul_wisp') {
    ctx.fillStyle = `rgba(102, 217, 232, ${(pulse * 0.9).toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    const wy1 = -10 + offsetY + Math.round(Math.sin(time * 4.5) * 3);
    const wy2 = -4 + offsetY + Math.round(Math.cos(time * 4.2) * 3);
    px(ctx, -12, wy1, 3, 3, '#c084fc');
    px(ctx, -11, wy1 + 1, 1, 1, '#fff');
    px(ctx, 9, wy2, 3, 3, '#66d9e8');
    px(ctx, 10, wy2 + 1, 1, 1, '#e3fafc');
  } else if (aura === 'angel_light') {
    ctx.fillStyle = `rgba(255, 243, 191, ${(pulse + 0.05).toFixed(2)})`;
    ctx.fillRect(-14, -18 + offsetY, 28, 38);
    px(ctx, -11, -14 + offsetY + Math.round(Math.sin(time * 3) * 2), 2, 2, '#ffffff');
    px(ctx, 10, -10 + offsetY + Math.round(Math.cos(time * 3) * 2), 2, 2, '#ffd43b');
  } else if (aura === 'hellfire') {
    ctx.fillStyle = `rgba(224, 49, 49, ${(pulse + 0.05).toFixed(2)})`;
    ctx.fillRect(-12, -16 + offsetY, 24, 34);
    const fy = -12 + offsetY - Math.round((time * 20) % 9);
    px(ctx, -10, fy, 2, 3, '#ff6b6b');
    px(ctx, 8, fy + 4, 2, 3, '#da77f2');
  } else if (aura === 'midnight_stars') {
    ctx.fillStyle = `rgba(116, 143, 252, ${(pulse * 0.85).toFixed(2)})`;
    ctx.fillRect(-11, -15 + offsetY, 22, 32);
    if (Math.sin(time * 6) > 0) px(ctx, -10, -13 + offsetY, 2, 2, '#e5dbff');
    if (Math.cos(time * 5) > 0) px(ctx, 8, -9 + offsetY, 2, 2, '#a5d8ff');
  } else if (aura === 'champagne_glint') {
    // Understated luxury champagne shimmer — quiet, refined, never gaudy
    const soft = 0.06 + 0.04 * Math.sin(time * 3.0);
    ctx.fillStyle = `rgba(230, 201, 142, ${soft.toFixed(2)})`;
    ctx.fillRect(-11, -14 + offsetY, 22, 30);
    const glintPhase = (time * 1.4) % 2;
    if (glintPhase < 0.6) {
      px(ctx, -9, -11 + offsetY, 1, 3, '#f7ebd2');
      px(ctx, -10, -10 + offsetY, 3, 1, '#c9a86a');
    } else if (glintPhase > 1.2 && glintPhase < 1.8) {
      px(ctx, 8, -5 + offsetY, 1, 3, '#f7ebd2');
      px(ctx, 7, -4 + offsetY, 3, 1, '#c9a86a');
    }
  }
}

function drawSkinBackStyle(
  ctx: CanvasRenderingContext2D,
  scarfStyle: SkinScarfId,
  scarfA: string,
  scarfB: string,
  offsetY: number,
  outline: string,
  time: number
): void {
  const flutter = Math.sin(time * 7) > 0 ? 1 : 0;
  if (scarfStyle === 'cape') {
    px(ctx, -10, 0 + offsetY, 10, 14, outline);
    px(ctx, -9, 1 + offsetY, 8, 12, scarfA);
    px(ctx, -9, 11 + offsetY, 8, 2, scarfB);
  } else if (scarfStyle === 'wings') {
    const flap = Math.round(Math.sin(time * 8) * 1.5);
    px(ctx, -15, -4 + offsetY + flap, 9, 6, outline);
    px(ctx, -14, -3 + offsetY + flap, 7, 4, scarfA);
    px(ctx, -16, -6 + offsetY + flap, 5, 3, scarfB);
    px(ctx, -12, 2 + offsetY + flap, 6, 4, scarfB);
  } else if (scarfStyle === 'angel_wings') {
    // Wide radiant feathered angel wings on both sides
    const flap = Math.round(Math.sin(time * 5.5) * 1.6);
    // Left wing (main visible side)
    px(ctx, -17, -6 + offsetY + flap, 11, 5, outline);
    px(ctx, -16, -5 + offsetY + flap, 9, 3, '#ffffff');
    px(ctx, -15, -1 + offsetY + flap, 9, 4, outline);
    px(ctx, -14, 0 + offsetY + flap, 7, 2, scarfA);
    px(ctx, -12, 3 + offsetY + flap, 6, 3, scarfB);
    px(ctx, -18, -8 + offsetY + flap, 5, 3, scarfB);
    // Subtle right wing peek for heroic silhouette
    px(ctx, 6, -5 + offsetY + flap, 9, 4, outline);
    px(ctx, 7, -4 + offsetY + flap, 7, 2, '#f8f9fa');
    px(ctx, 8, -1 + offsetY + flap, 6, 3, scarfB);
  } else if (scarfStyle === 'demon_wings') {
    // Jagged bat-like devil wings with glowing rim
    const flap = Math.round(Math.sin(time * 6.5) * 1.5);
    // Left wing
    px(ctx, -18, -8 + offsetY + flap, 11, 3, outline);
    px(ctx, -17, -7 + offsetY + flap, 9, 2, scarfB);
    px(ctx, -16, -5 + offsetY + flap, 10, 6, outline);
    px(ctx, -15, -4 + offsetY + flap, 8, 4, scarfA);
    px(ctx, -18, 0 + offsetY + flap, 4, 3, scarfB);
    px(ctx, -13, 1 + offsetY + flap, 4, 3, scarfA);
    // Right wing peek
    px(ctx, 7, -7 + offsetY + flap, 8, 3, outline);
    px(ctx, 8, -6 + offsetY + flap, 6, 2, scarfB);
    px(ctx, 8, -3 + offsetY + flap, 6, 4, scarfA);
  } else if (scarfStyle === 'soul_cloak') {
    // Tattered flowing spectral cloak
    px(ctx, -11, -1 + offsetY, 11, 15, outline);
    px(ctx, -10, 0 + offsetY, 9, 12, scarfA);
    px(ctx, -10, 11 + offsetY, 3, 3 + flutter, scarfB);
    px(ctx, -6, 12 + offsetY, 3, 2 + (1 - flutter), scarfB);
    px(ctx, -2, 11 + offsetY, 2, 3, scarfB);
  } else if (scarfStyle === 'wide_sash') {
    px(ctx, -10, 1 + offsetY, 4, 12 + flutter, outline);
    px(ctx, -9, 2 + offsetY, 2, 10 + flutter, scarfA);
    px(ctx, -9, 10 + offsetY, 2, 2, scarfB);
  } else if (scarfStyle === 'silk_drape') {
    // Sleek tailored ivory silk scarf with refined champagne-gold hem & twin swallowtails
    px(ctx, -12, 0 + offsetY, 8, 4, outline);
    px(ctx, -11, 1 + offsetY, 6, 2, scarfA);
    px(ctx, -14, 3 + offsetY + flutter, 5, 9, outline);
    px(ctx, -13, 4 + offsetY + flutter, 3, 7, scarfA);
    px(ctx, -13, 10 + offsetY + flutter, 3, 1, scarfB);
    px(ctx, -10, 4 + offsetY + (1 - flutter), 4, 10, outline);
    px(ctx, -9, 5 + offsetY + (1 - flutter), 2, 8, scarfA);
    px(ctx, -9, 12 + offsetY + (1 - flutter), 2, 1, scarfB);
  } else if (scarfStyle === 'short') {
    px(ctx, -10, -2 + offsetY, 4, 5 + flutter, scarfA);
    px(ctx, -11, 2 + offsetY, 3, 2, scarfB);
  }
}

function drawSkinHeadgear(
  ctx: CanvasRenderingContext2D,
  headgear: SkinHeadgearId,
  offsetY: number,
  outline: string,
  flashWhite: boolean
): void {
  if (headgear === 'none' || flashWhite) return;

  if (headgear === 'antlers') {
    px(ctx, -7, -11 + offsetY, 14, 2, '#f8f9fa');
    px(ctx, -5, -13 + offsetY, 10, 2, '#c92a2a');
    px(ctx, -2, -15 + offsetY, 4, 2, '#f8f9fa');
    px(ctx, -9, -18 + offsetY, 4, 8, outline);
    px(ctx, -8, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, -12, -17 + offsetY, 4, 3, outline);
    px(ctx, -11, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, -10, -21 + offsetY, 3, 4, outline);
    px(ctx, -9, -20 + offsetY, 1, 3, '#e8bc8e');
    px(ctx, 5, -18 + offsetY, 4, 8, outline);
    px(ctx, 6, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, 8, -17 + offsetY, 4, 3, outline);
    px(ctx, 8, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, 7, -21 + offsetY, 3, 4, outline);
    px(ctx, 8, -20 + offsetY, 1, 3, '#e8bc8e');
  } else if (headgear === 'peci') {
    // Velvet black peci songkok with subtle gold trim
    px(ctx, -7, -15 + offsetY, 14, 6, outline);
    px(ctx, -6, -14 + offsetY, 12, 5, '#1b1d24');
    px(ctx, -5, -13 + offsetY, 3, 3, '#3c4252');
    px(ctx, -6, -10 + offsetY, 12, 1, '#ffd43b');
  } else if (headgear === 'sorban') {
    // White wrapped turban with gold brooch
    px(ctx, -9, -14 + offsetY, 18, 6, outline);
    px(ctx, -8, -13 + offsetY, 16, 4, '#f8f9fa');
    px(ctx, -6, -16 + offsetY, 12, 3, '#e9ecef');
    px(ctx, -2, -13 + offsetY, 4, 3, '#20c997');
    px(ctx, -1, -12 + offsetY, 2, 1, '#ffd43b');
  } else if (headgear === 'caping') {
    // Wide conical bamboo straw hat
    px(ctx, -13, -11 + offsetY, 26, 3, outline);
    px(ctx, -12, -10 + offsetY, 24, 2, '#d4a359');
    px(ctx, -8, -13 + offsetY, 16, 3, '#e8bc72');
    px(ctx, -4, -15 + offsetY, 8, 2, '#f5d293');
    px(ctx, -2, -16 + offsetY, 4, 1, '#9c6628');
  } else if (headgear === 'crown') {
    px(ctx, -9, -16 + offsetY, 18, 4, outline);
    px(ctx, -8, -15 + offsetY, 16, 2, '#ffd43b');
    px(ctx, -10, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, 7, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, -2, -20 + offsetY, 4, 6, '#fff9db');
    px(ctx, -1, -18 + offsetY, 2, 3, '#ff6b6b');
  } else if (headgear === 'ribbon_id') {
    // Patriotic Indonesian red-white headband ribbon + gold star pin
    px(ctx, -8, -13 + offsetY, 16, 3, outline);
    px(ctx, -7, -12 + offsetY, 14, 1, '#e03131');
    px(ctx, -7, -11 + offsetY, 14, 1, '#f8f9fa');
    px(ctx, -11, -12 + offsetY, 4, 2, '#e03131');
    px(ctx, -11, -10 + offsetY, 4, 2, '#f8f9fa');
    px(ctx, 1, -13 + offsetY, 3, 3, '#ffd43b');
  } else if (headgear === 'santa_hat') {
    px(ctx, -8, -12 + offsetY, 16, 3, '#f8f9fa');
    px(ctx, -6, -15 + offsetY, 11, 3, '#c92a2a');
    px(ctx, -4, -18 + offsetY, 7, 3, '#e03131');
    px(ctx, -8, -19 + offsetY, 4, 3, '#f8f9fa');
  } else if (headgear === 'gold_band') {
    px(ctx, -8, -13 + offsetY, 16, 3, outline);
    px(ctx, -7, -12 + offsetY, 14, 2, '#ffd43b');
    px(ctx, -2, -13 + offsetY, 4, 3, '#fff9db');
  } else if (headgear === 'demon_horns_red') {
    // Fierce curved crimson oni horns with glowing fiery tips
    px(ctx, -9, -15 + offsetY, 4, 6, outline);
    px(ctx, -8, -14 + offsetY, 2, 5, '#c92a2a');
    px(ctx, -11, -19 + offsetY, 4, 5, outline);
    px(ctx, -10, -18 + offsetY, 2, 4, '#ff4d4f');
    px(ctx, -10, -21 + offsetY, 2, 3, '#ffd43b');

    px(ctx, 5, -15 + offsetY, 4, 6, outline);
    px(ctx, 6, -14 + offsetY, 2, 5, '#c92a2a');
    px(ctx, 7, -19 + offsetY, 4, 5, outline);
    px(ctx, 8, -18 + offsetY, 2, 4, '#ff4d4f');
    px(ctx, 8, -21 + offsetY, 2, 3, '#ffd43b');
  } else if (headgear === 'demon_horns_black') {
    // Sharp obsidian devil horns with crimson/violet glowing tips
    px(ctx, -9, -15 + offsetY, 4, 6, '#3b0764');
    px(ctx, -8, -14 + offsetY, 2, 5, '#120b1c');
    px(ctx, -11, -20 + offsetY, 4, 6, '#3b0764');
    px(ctx, -10, -19 + offsetY, 2, 4, '#09070d');
    px(ctx, -11, -22 + offsetY, 2, 2, '#ff4d4f');

    px(ctx, 5, -15 + offsetY, 4, 6, '#3b0764');
    px(ctx, 6, -14 + offsetY, 2, 5, '#120b1c');
    px(ctx, 7, -20 + offsetY, 4, 6, '#3b0764');
    px(ctx, 8, -19 + offsetY, 2, 4, '#09070d');
    px(ctx, 9, -22 + offsetY, 2, 2, '#ff4d4f');
  } else if (headgear === 'angel_halo') {
    // Floating radiant golden halo ring
    px(ctx, -7, -18 + offsetY, 14, 2, '#ffd43b');
    px(ctx, -8, -17 + offsetY, 2, 2, '#fcc419');
    px(ctx, 6, -17 + offsetY, 2, 2, '#fcc419');
    px(ctx, -7, -16 + offsetY, 14, 1, '#fff9db');
    px(ctx, -2, -18 + offsetY, 4, 1, '#ffffff');
  } else if (headgear === 'moon_crescent') {
    // Sleek midnight crescent crest on brow
    px(ctx, -8, -12 + offsetY, 16, 2, '#1c2c66');
    px(ctx, -2, -19 + offsetY, 5, 2, '#a5d8ff');
    px(ctx, -4, -17 + offsetY, 3, 4, '#dbe4ff');
    px(ctx, -2, -14 + offsetY, 5, 2, '#74c0fc');
    px(ctx, 2, -18 + offsetY, 2, 2, '#ffffff');
  } else if (headgear === 'samurai_crest') {
    // Armored kabuto brow plate + brass V-crest
    px(ctx, -9, -13 + offsetY, 18, 4, outline);
    px(ctx, -8, -12 + offsetY, 16, 2, '#495057');
    px(ctx, -1, -15 + offsetY, 3, 4, '#ffd43b');
    px(ctx, -6, -18 + offsetY, 3, 4, '#ffd43b');
    px(ctx, -4, -16 + offsetY, 3, 2, '#ffe066');
    px(ctx, 4, -18 + offsetY, 3, 4, '#ffd43b');
    px(ctx, 2, -16 + offsetY, 3, 2, '#ffe066');
  } else if (headgear === 'kitsune_ears') {
    // Pointed fox ears with warm cream interior
    px(ctx, -8, -17 + offsetY, 5, 6, outline);
    px(ctx, -7, -16 + offsetY, 3, 5, '#f76707');
    px(ctx, -6, -15 + offsetY, 2, 3, '#fff4e6');
    px(ctx, 3, -17 + offsetY, 5, 6, outline);
    px(ctx, 4, -16 + offsetY, 3, 5, '#f76707');
    px(ctx, 4, -15 + offsetY, 2, 3, '#fff4e6');
  } else if (headgear === 'void_crown') {
    // Jagged dark-violet floating sovereign crown
    px(ctx, -9, -16 + offsetY, 18, 3, '#120b1c');
    px(ctx, -8, -15 + offsetY, 16, 1, '#c084fc');
    px(ctx, -9, -20 + offsetY, 3, 5, '#5f3dc4');
    px(ctx, -1, -22 + offsetY, 3, 7, '#7048e8');
    px(ctx, 6, -20 + offsetY, 3, 5, '#5f3dc4');
    px(ctx, 0, -21 + offsetY, 1, 2, '#66d9e8');
  }
}

function drawSkinFaceOverlay(
  ctx: CanvasRenderingContext2D,
  face: SkinFaceId,
  offsetY: number,
  flashWhite: boolean,
  eyeColor: string
): void {
  if (flashWhite || face === 'classic') return;
  if (face === 'kitsune') {
    // White fox mask covering upper-mid face with red markings
    px(ctx, -4, -5 + offsetY, 10, 5, '#f8f9fa');
    px(ctx, -3, -4 + offsetY, 2, 1, '#e03131');
    px(ctx, 3, -4 + offsetY, 2, 1, '#e03131');
    px(ctx, -1, -3 + offsetY, 2, 2, '#1c0b10');
    px(ctx, 3, -3 + offsetY, 2, 2, '#1c0b10');
    px(ctx, 1, -1 + offsetY, 2, 1, '#e03131');
  } else if (face === 'santa_beard') {
    px(ctx, -3, -1 + offsetY, 9, 4, '#f8f9fa');
    px(ctx, -2, 2 + offsetY, 7, 2, '#e9ecef');
  } else if (face === 'glasses') {
    px(ctx, -3, -4 + offsetY, 9, 3, '#120b1c');
    px(ctx, -2, -3 + offsetY, 3, 2, '#74c0fc');
    px(ctx, 2, -3 + offsetY, 3, 2, '#74c0fc');
    px(ctx, -1, -3 + offsetY, 1, 1, '#ffffff');
    px(ctx, 3, -3 + offsetY, 1, 1, '#ffffff');
  } else if (face === 'glow_eyes') {
    px(ctx, -1, -3 + offsetY, 3, 2, eyeColor);
    px(ctx, 3, -3 + offsetY, 3, 2, '#fff9db');
  } else if (face === 'gold_mask') {
    px(ctx, -4, -2 + offsetY, 9, 4, '#d4a359');
    px(ctx, -3, -1 + offsetY, 7, 2, '#ffd43b');
    px(ctx, -1, -1 + offsetY, 1, 2, '#5c3a21');
    px(ctx, 2, -1 + offsetY, 1, 2, '#5c3a21');
  }
}

/**
 * Bespoke retro pixel-art avatar exclusively for the Game Master:
 * neat side-swept black hair, calm unmasked smiling face, crisp white collared shirt,
 * left chest pocket with gold GM pin, signature crimson necktie, dark trousers,
 * polished black shoes, and a subtle crimson-gold studio halo.
 */
function drawGmAvatarSprite(
  ctx: CanvasRenderingContext2D,
  pose: 'idle' | 'cling' | 'leap' | 'ko',
  flashWhite: boolean,
  breath: number,
  time: number,
  emote?: { id: EmoteId; progress: number } | null
): void {
  const outline = flashWhite ? '#ffffff' : '#0b0812';
  const skin = flashWhite ? '#ffffff' : '#f0be96';
  const skinShade = flashWhite ? '#ffffff' : '#d99d73';
  const hair = flashWhite ? '#ffffff' : '#141418';
  const hairHi = flashWhite ? '#ffffff' : '#2f3340';
  const eye = flashWhite ? '#ffffff' : '#160e0e';
  const shirt = flashWhite ? '#ffffff' : '#f8f9fa';
  const shirtShade = flashWhite ? '#ffffff' : '#dce4ef';
  const collar = flashWhite ? '#ffffff' : '#ffffff';
  const tie = flashWhite ? '#ffffff' : '#c92a2a';
  const tieDark = flashWhite ? '#ffffff' : '#8f1a1a';
  const tieHi = flashWhite ? '#ffffff' : '#ff6b6b';
  const belt = flashWhite ? '#ffffff' : '#1e222b';
  const pants = flashWhite ? '#ffffff' : '#1b1f2a';
  const pantsHi = flashWhite ? '#ffffff' : '#2f3647';
  const shoe = flashWhite ? '#ffffff' : '#0d0f14';
  const shoeHi = flashWhite ? '#ffffff' : '#6c757d';
  const gold = flashWhite ? '#ffffff' : '#ffd43b';

  // Soft stepped crimson-gold halo aura (nod to classic red portrait backdrop — no hard rectangle)
  if (!flashWhite) {
    const pulse = 0.14 + 0.05 * Math.sin(time * 4.2);
    ctx.fillStyle = `rgba(201, 42, 42, ${(pulse * 0.65).toFixed(2)})`;
    ctx.fillRect(-10, -14 + breath, 20, 26);
    ctx.fillRect(-12, -10 + breath, 24, 18);
    ctx.fillStyle = `rgba(255, 107, 107, ${(pulse * 0.5).toFixed(2)})`;
    ctx.fillRect(-8, -12 + breath, 16, 22);
    // Gentle floating golden sparkles
    const sy = -13 + breath + Math.round(Math.sin(time * 3.8) * 1.5);
    px(ctx, -11, sy, 2, 2, '#ffe066');
    px(ctx, 10, sy + 5, 2, 2, '#ff8787');
    if (Math.sin(time * 5.5) > 0.2) {
      px(ctx, -9, 2 + breath, 1, 2, '#fff9db');
      px(ctx, 9, -8 + breath, 1, 2, '#ffd43b');
    }
  }

  if (pose === 'idle') {
    // Ears peeking neatly left & right (distinct warm skin tone)
    px(ctx, -8, -8 + breath, 2, 4, outline);
    px(ctx, -7, -7 + breath, 2, 2, skin);
    px(ctx, 6, -8 + breath, 2, 4, outline);
    px(ctx, 5, -7 + breath, 2, 2, skin);

    // Clean head outline
    px(ctx, -6, -13 + breath, 12, 13, outline);
    px(ctx, -6, -10 + breath, 12, 9, outline);

    // Warm face + soft cheek/jawline shading
    px(ctx, -5, -10 + breath, 10, 9, skin);
    px(ctx, -5, -2 + breath, 10, 1, skinShade);
    px(ctx, -5, -10 + breath, 1, 8, skinShade);
    px(ctx, 4, -10 + breath, 1, 8, skinShade);

    // Neat short black side-swept hair (stops cleanly above ears matching photo)
    px(ctx, -6, -14 + breath, 12, 4, hair);
    px(ctx, -5, -15 + breath, 10, 2, hair);
    px(ctx, -2, -16 + breath, 7, 2, hair);
    px(ctx, 1, -15 + breath, 5, 2, hairHi);
    px(ctx, -4, -14 + breath, 4, 1, hairHi);
    // Clean short sideburns ending neatly at ear top
    px(ctx, -6, -11 + breath, 1, 3, hair);
    px(ctx, 5, -11 + breath, 1, 2, hair);
    // Subtle hairline parting notch
    px(ctx, -3, -11 + breath, 2, 1, skin);

    // Eyebrows
    px(ctx, -4, -8 + breath, 3, 1, hair);
    px(ctx, 1, -8 + breath, 3, 1, hair);

    // Calm eyes (or wide startled white eyes during Kaget emote!)
    if (emote?.id === 'sweat' && !flashWhite) {
      px(ctx, -4, -7 + breath, 3, 3, '#ffffff');
      px(ctx, -3, -6 + breath, 1, 2, eye);
      px(ctx, 1, -7 + breath, 3, 3, '#ffffff');
      px(ctx, 2, -6 + breath, 1, 2, eye);
    } else {
      px(ctx, -3, -6 + breath, 2, 2, eye);
      px(ctx, 1, -6 + breath, 2, 2, eye);
      if (!flashWhite) {
        px(ctx, -3, -6 + breath, 1, 1, '#f8f9fa');
        px(ctx, 1, -6 + breath, 1, 1, '#f8f9fa');
      }
    }

    // Nose hint & calm slight smile
    px(ctx, -1, -4 + breath, 1, 1, skinShade);
    px(ctx, -2, -2 + breath, 4, 1, flashWhite ? '#ffffff' : '#9e5a49');

    // Neck
    px(ctx, -2, -1 + breath, 4, 2, skinShade);

    // Crisp white collared dress shirt torso
    px(ctx, -7, 0 + breath, 14, 11, outline);
    px(ctx, -6, 1 + breath, 12, 8, shirt);
    // Tailored cool-gray side creases
    px(ctx, -6, 1 + breath, 2, 7, shirtShade);
    px(ctx, 4, 1 + breath, 2, 7, shirtShade);

    // Crisp folded collar points
    px(ctx, -4, 0 + breath, 3, 2, collar);
    px(ctx, -4, 2 + breath, 2, 1, shirtShade);
    px(ctx, 1, 0 + breath, 3, 2, collar);
    px(ctx, 2, 2 + breath, 2, 1, shirtShade);

    // Left chest pocket + tiny golden GM pin
    px(ctx, 2, 3 + breath, 3, 3, shirtShade);
    px(ctx, 2, 4 + breath, 2, 2, shirt);
    if (!flashWhite) px(ctx, 3, 2 + breath, 1, 1, gold);

    // Signature crimson red necktie (knot + tapered blade to belt)
    px(ctx, -1, 1 + breath, 2, 2, tieDark);
    px(ctx, -1, 1 + breath, 1, 1, tieHi);
    px(ctx, -1, 3 + breath, 2, 5, tie);
    px(ctx, 0, 3 + breath, 1, 4, tieHi);
    px(ctx, -1, 7 + breath, 2, 1, tieDark);

    // Dark leather belt + gold buckle
    px(ctx, -6, 8 + breath, 12, 2, belt);
    px(ctx, -1, 8 + breath, 2, 2, gold);

    // Arms (white long sleeves, animated for wave / clap / joget!)
    const waving = emote?.id === 'wave';
    const clapping = emote?.id === 'clap' && Math.sin(time * 22) > 0;
    const dancing = emote?.id === 'joget';
    const armLeftY = dancing ? (Math.sin(time * 12) > 0 ? -4 : 1) : 1;
    const armRightY = waving
      ? -5 + Math.round(Math.sin(time * 14) * 2)
      : dancing
        ? Math.sin(time * 12) > 0
          ? 1
          : -4
        : 1;

    px(ctx, -9, armLeftY + breath, 3, 8, outline);
    px(ctx, -8, armLeftY + 1 + breath, 2, 5, shirt);
    px(ctx, -8, armLeftY + 1 + breath, 1, 5, shirtShade);
    px(ctx, -8, armLeftY + 6 + breath, 2, 2, skin);

    if (clapping) {
      px(ctx, 0, 2 + breath, 6, 4, outline);
      px(ctx, 2, 3 + breath, 3, 2, skin);
    } else {
      px(ctx, 6, armRightY + breath, 3, 8, outline);
      px(ctx, 6, armRightY + 1 + breath, 2, 5, shirt);
      px(ctx, 7, armRightY + 1 + breath, 1, 5, shirtShade);
      px(ctx, 6, armRightY + 6 + breath, 2, 2, skin);
    }

    // Dark formal trousers & glossy black shoes
    px(ctx, -6, 10, 5, 7, outline);
    px(ctx, -5, 10, 3, 5, pants);
    px(ctx, -5, 10, 1, 4, pantsHi);
    px(ctx, -5, 15, 4, 2, shoe);
    if (!flashWhite) px(ctx, -4, 15, 2, 1, shoeHi);

    px(ctx, 1, 10, 5, 7, outline);
    px(ctx, 2, 10, 3, 5, pants);
    px(ctx, 2, 10, 1, 4, pantsHi);
    px(ctx, 2, 15, 4, 2, shoe);
    if (!flashWhite) px(ctx, 3, 15, 2, 1, shoeHi);
  } else if (pose === 'ko') {
    px(ctx, -8, -12, 16, 22, outline);
    px(ctx, -6, -10, 12, 9, skin);
    px(ctx, -6, -13, 12, 4, hair);
    px(ctx, -2, -15, 6, 2, hair);
    px(ctx, -3, -14, 4, 1, hairHi);
    px(ctx, -4, -8, 3, 1, hair);
    px(ctx, 1, -8, 3, 1, hair);
    px(ctx, -3, -6, 2, 1, eye);
    px(ctx, 2, -6, 2, 1, eye);
    px(ctx, -2, -3, 4, 1, flashWhite ? '#ffffff' : '#9e5a49');
    px(ctx, -7, 0, 14, 8, shirt);
    px(ctx, -1, 1, 2, 6, tie);
    px(ctx, -6, 7, 12, 2, belt);
    px(ctx, -1, 7, 2, 2, gold);
    px(ctx, -9, 8, 5, 5, pants);
    px(ctx, 4, 8, 5, 5, pants);
  } else if (pose === 'leap') {
    px(ctx, -9, -11, 18, 21, outline);
    // Slight trailing crimson tie while leaping!
    px(ctx, -10, 1, 6, 3, tie);
    px(ctx, -8, -9, 14, 10, skin);
    px(ctx, -8, -13, 14, 5, hair);
    px(ctx, -3, -15, 7, 2, hair);
    px(ctx, -2, -14, 4, 1, hairHi);
    px(ctx, -7, -10, 2, 4, hair);
    px(ctx, 0, -7, 4, 1, hair);
    px(ctx, 1, -5, 2, 2, eye);
    px(ctx, 2, -2, 3, 1, flashWhite ? '#ffffff' : '#9e5a49');
    px(ctx, -7, 1, 13, 7, shirt);
    px(ctx, 0, 1, 3, 6, tie);
    px(ctx, -7, 6, 13, 2, belt);
    px(ctx, 0, 6, 2, 2, gold);
    px(ctx, -8, 7, 7, 5, pants);
    px(ctx, 1, 6, 7, 5, pants);
    px(ctx, -8, 11, 4, 2, shoe);
    px(ctx, 4, 10, 4, 2, shoe);
  } else {
    // Clinging / climbing pose facing the tree trunk
    // Trailing red tie edge fluttering slightly behind collar
    const flutter = Math.sin(time * 9) > 0 ? 1 : 0;
    px(ctx, -9, 1 + breath + flutter, 3, 5, tieDark);
    px(ctx, -8, 2 + breath + flutter, 2, 3, tie);

    // Outer silhouette
    px(ctx, -7, -12 + breath, 14, 13, outline);
    px(ctx, -7, 0 + breath, 14, 10, outline);

    // Face & side-swept black hair in profile facing trunk
    px(ctx, -5, -10 + breath, 11, 9, skin);
    px(ctx, -5, -10 + breath, 2, 8, skinShade);
    px(ctx, -7, -13 + breath, 13, 4, hair);
    px(ctx, -5, -15 + breath, 10, 2, hair);
    px(ctx, 0, -16 + breath, 6, 2, hair);
    px(ctx, -3, -14 + breath, 5, 1, hairHi);
    px(ctx, -7, -11 + breath, 3, 4, hair);

    // Focused eyebrow & eyes facing trunk
    px(ctx, 0, -7 + breath, 5, 1, hair);
    px(ctx, 0, -5 + breath, 2, 2, eye);
    px(ctx, 3, -5 + breath, 2, 2, eye);
    px(ctx, 2, -2 + breath, 3, 1, flashWhite ? '#ffffff' : '#9e5a49');

    // White dress shirt, collar, gold GM pin & crimson tie
    px(ctx, -6, 1 + breath, 12, 8, shirt);
    px(ctx, -6, 1 + breath, 3, 7, shirtShade);
    px(ctx, -2, 0 + breath, 5, 2, collar);
    px(ctx, 1, 1 + breath, 2, 6, tie);
    px(ctx, 2, 1 + breath, 1, 5, tieHi);
    if (!flashWhite) px(ctx, -3, 2 + breath, 1, 1, gold);
    px(ctx, -6, 6 + breath, 12, 2, belt);
    px(ctx, 1, 6 + breath, 2, 2, gold);

    // Gripping white shirt sleeve arm reaching onto trunk
    px(ctx, 5, -1 + breath, 7, 4, outline);
    px(ctx, 5, 0 + breath, 5, 2, shirt);
    px(ctx, 9, 0 + breath, 3, 2, skin);

    // Dark formal trousers & glossy black shoes gripping trunk
    px(ctx, -3, 8, 12, 5, outline);
    px(ctx, -1, 9, 9, 3, pants);
    px(ctx, 6, 9, 3, 3, shoe);

    px(ctx, -8, 9, 7, 7, outline);
    px(ctx, -6, 10, 4, 5, pants);
    px(ctx, -4, 14, 4, 2, shoe);
  }
}

/**
 * Draws the crisp retro pixel-art ninja with katana, headband, high-contrast rim highlight, and custom skins.
 */
export function drawNinjaSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: Side,
  scaleX: number,
  scaleY: number,
  rotation: number,
  pose: 'idle' | 'cling' | 'leap' | 'ko',
  flashWhite: boolean,
  time: number,
  skinId: NinjaSkinId = 'default',
  emote?: { id: EmoteId; progress: number } | null
): void {
  const skinDef = getNinjaSkin(skinId);
  const p = skinDef.palette;
  const parts = resolveSkinParts(skinDef);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Emote body bounce / dance / laugh / bow motion
  let emoteY = 0;
  let emoteRot = 0;
  let emoteScaleX = 1;
  let emoteScaleY = 1;
  if (emote) {
    if (emote.id === 'joget') {
      emoteY = -Math.abs(Math.sin(time * 12)) * 4;
      emoteRot = Math.sin(time * 12) * 0.16;
      emoteScaleX = 1 + Math.sin(time * 24) * 0.08;
      emoteScaleY = 1 - Math.sin(time * 24) * 0.06;
    } else if (emote.id === 'taunt_laugh') {
      emoteY = Math.sin(time * 26) * 1.8;
      emoteRot = Math.sin(time * 18) * 0.08;
    } else if (emote.id === 'bow') {
      emoteRot = (side === 'right' ? -1 : 1) * Math.sin(emote.progress * Math.PI) * 0.36;
      emoteY = Math.sin(emote.progress * Math.PI) * 2;
    } else if (emote.id === 'sweat') {
      emoteRot = Math.sin(time * 32) * 0.06;
    } else if (emote.id === 'clap') {
      emoteY = -Math.abs(Math.sin(time * 11)) * 2;
    } else if (emote.id === 'wave') {
      emoteRot = Math.sin(time * 9) * 0.05;
    }
  }

  if (rotation + emoteRot !== 0) ctx.rotate(rotation + emoteRot);
  ctx.translate(0, Math.round(emoteY));

  const flipX = side === 'right' ? -1 : 1;
  ctx.scale(flipX * scaleX * emoteScaleX * 1.12, scaleY * emoteScaleY * 1.12);

  const outline = flashWhite ? '#ffffff' : '#0b0812';
  const suitDark = flashWhite ? '#ffffff' : p.suitDark;
  const suitMid = flashWhite ? '#ffffff' : p.suitMid;
  const suitRim = flashWhite ? '#ffffff' : p.suitRim;
  const skin = flashWhite ? '#ffffff' : p.skin;
  const eye = flashWhite ? '#ffffff' : p.eye;
  const band = flashWhite ? '#ffffff' : p.band;
  const bandLight = flashWhite ? '#ffffff' : p.bandLight;
  const belt = flashWhite ? '#ffffff' : p.belt;
  const steel = flashWhite ? '#ffffff' : p.steel;
  const trim = flashWhite ? '#ffffff' : p.trim;
  const boots = flashWhite ? '#ffffff' : p.boots;

  const breath =
    pose === 'cling'
      ? Math.sin(time * 6) > 0.4
        ? -1
        : 0
      : pose === 'idle'
        ? Math.sin(time * 3.5) > 0.4
          ? -1
          : 0
        : 0;

  if (skinDef.specialFeature === 'gm_avatar') {
    drawGmAvatarSprite(ctx, pose, flashWhite, breath, time, emote);
    ctx.restore();
    return;
  }

  if (!flashWhite) {
    drawSkinAura(ctx, parts.aura, breath, time);
    drawSkinBackStyle(ctx, parts.scarf, p.scarfA, p.scarfB, breath, outline, time);
  }

  if (pose === 'idle') {
    // Upright heroic lobby stance (feet planted straight on ground, NOT gripping trunk)
    px(ctx, -10, -15 + breath, 4, 3, trim);
    px(ctx, -9, -12 + breath, 3, 6, steel);
    px(ctx, -7, -6 + breath, 3, 5, steel);

    // Outer head & torso silhouette
    px(ctx, -8, -12 + breath, 16, 13, outline);
    px(ctx, -7, 0 + breath, 14, 11, outline);

    // Head hood & crisp rim light
    px(ctx, -6, -10 + breath, 12, 9, suitDark);
    px(ctx, -6, -10 + breath, 3, 8, suitRim);

    // Headband
    px(ctx, -7, -7 + breath, 14, 3, band);
    px(ctx, -6, -7 + breath, 7, 1, bandLight);

    // Calm focused shinobi eyes — or wide startled white eyes during Kaget emote!
    px(ctx, -3, -4 + breath, 8, 3, skin);
    if (emote?.id === 'sweat' && !flashWhite) {
      px(ctx, -2, -5 + breath, 3, 4, '#ffffff');
      px(ctx, -1, -4 + breath, 1, 2, '#120a14');
      px(ctx, 2, -5 + breath, 3, 4, '#ffffff');
      px(ctx, 3, -4 + breath, 1, 2, '#120a14');
    } else {
      px(ctx, -1, -3 + breath, 2, 2, eye);
      px(ctx, 2, -3 + breath, 2, 2, eye);
    }

    drawSkinFaceOverlay(ctx, parts.face, breath, flashWhite, p.eye);
    drawSkinHeadgear(ctx, parts.headgear, breath, outline, flashWhite);

    // Upright torso & sash belt
    px(ctx, -5, 1 + breath, 10, 9, suitMid);
    px(ctx, -5, 1 + breath, 2, 8, suitRim);
    px(ctx, -5, 6 + breath, 10, 2, belt);
    if ((skinDef.id === 'natal2026' || parts.headgear === 'santa_hat') && !flashWhite) {
      px(ctx, -1, 6 + breath, 2, 2, '#ffd43b');
      px(ctx, -5, 1 + breath, 10, 2, '#f8f9fa');
    }

    // Arms (raised when waving/clapping/dancing!)
    const waving = emote?.id === 'wave';
    const clapping = emote?.id === 'clap' && Math.sin(time * 22) > 0;
    const dancing = emote?.id === 'joget';
    const armLeftY = dancing ? (Math.sin(time * 12) > 0 ? -4 : 1) : 1;
    const armRightY = waving ? -5 + Math.round(Math.sin(time * 14) * 2) : dancing ? (Math.sin(time * 12) > 0 ? 1 : -4) : 1;

    px(ctx, -8, armLeftY + breath, 3, 8, outline);
    px(ctx, -7, armLeftY + 1 + breath, 2, 5, suitMid);
    px(ctx, -7, armLeftY + 6 + breath, 2, 2, skin);

    if (clapping) {
      px(ctx, 0, 2 + breath, 6, 4, outline);
      px(ctx, 2, 3 + breath, 3, 2, skin);
    } else {
      px(ctx, 5, armRightY + breath, 3, 8, outline);
      px(ctx, 5, armRightY + 1 + breath, 2, 5, suitMid);
      px(ctx, 5, armRightY + 6 + breath, 2, 2, skin);
    }

    // Both legs standing straight and planted firmly on the grass
    px(ctx, -6, 10, 5, 7, outline);
    px(ctx, -5, 10, 3, 5, suitDark);
    px(ctx, -5, 15, 4, 2, boots);

    px(ctx, 1, 10, 5, 7, outline);
    px(ctx, 2, 10, 3, 5, suitDark);
    px(ctx, 2, 15, 4, 2, boots);
  } else if (pose === 'ko') {
    px(ctx, -9, -12, 18, 22, outline);
    px(ctx, -7, -10, 14, 10, suitDark);
    px(ctx, -6, -6, 12, 4, band);
    px(ctx, -4, -5, 8, 3, skin);
    px(ctx, -2, -4, 1, 1, eye);
    px(ctx, 1, -4, 1, 1, eye);
    drawSkinFaceOverlay(ctx, parts.face, 0, flashWhite, p.eye);
    drawSkinHeadgear(ctx, parts.headgear, 0, outline, flashWhite);
    px(ctx, -7, 0, 14, 8, suitMid);
    px(ctx, -5, 2, 10, 2, belt);
    px(ctx, -9, 7, 5, 5, suitDark);
    px(ctx, 4, 7, 5, 5, suitDark);
  } else if (pose === 'leap') {
    px(ctx, -10, -11, 20, 21, outline);
    px(ctx, -8, -9, 15, 11, suitDark);
    px(ctx, -7, -5, 13, 3, band);
    px(ctx, -4, -4, 9, 3, skin);
    px(ctx, 1, -3, 2, 2, eye);
    drawSkinFaceOverlay(ctx, parts.face, 1, flashWhite, p.eye);
    drawSkinHeadgear(ctx, parts.headgear, 1, outline, flashWhite);
    px(ctx, -8, 1, 14, 7, suitMid);
    px(ctx, -6, 2, 12, 2, suitRim);
    px(ctx, -13, -13, 4, 4, steel);
    px(ctx, -10, -10, 4, 4, steel);
    px(ctx, -9, 6, 7, 5, suitDark);
    px(ctx, 1, 5, 7, 5, suitDark);
  } else {
    // Katana hilt diagonal on back
    px(ctx, -11, -15 + breath, 4, 3, trim);
    px(ctx, -10, -12 + breath, 3, 5, steel);
    px(ctx, -8, -7 + breath, 3, 4, steel);

    // Outer silhouette
    px(ctx, -8, -12 + breath, 16, 13, outline);
    px(ctx, -7, 0 + breath, 14, 10, outline);

    // Head hood & crisp rim light
    px(ctx, -6, -10 + breath, 12, 9, suitDark);
    px(ctx, -6, -10 + breath, 3, 8, suitRim);

    // Headband
    px(ctx, -7, -7 + breath, 14, 3, band);
    px(ctx, -6, -7 + breath, 7, 1, bandLight);

    // Focused shinobi eyes facing trunk
    px(ctx, -2, -4 + breath, 8, 3, skin);
    px(ctx, 2, -3 + breath, 2, 2, eye);
    px(ctx, -1, -3 + breath, 2, 2, eye);

    drawSkinFaceOverlay(ctx, parts.face, breath, flashWhite, p.eye);
    drawSkinHeadgear(ctx, parts.headgear, breath, outline, flashWhite);

    // Torso & belt
    px(ctx, -6, 1 + breath, 12, 8, suitMid);
    px(ctx, -6, 1 + breath, 3, 7, suitRim);
    px(ctx, -6, 5 + breath, 12, 2, belt);
    if ((skinDef.id === 'natal2026' || parts.headgear === 'santa_hat') && !flashWhite) {
      px(ctx, -1, 5 + breath, 2, 2, '#ffd43b');
      px(ctx, -6, 1 + breath, 12, 2, '#f8f9fa');
    }

    // Gripping arms on trunk
    px(ctx, 5, -1 + breath, 7, 4, outline);
    px(ctx, 5, 0 + breath, 6, 2, suitMid);
    px(ctx, 9, 0 + breath, 3, 2, skin);

    // Tucked gripping legs
    px(ctx, -3, 8, 12, 5, outline);
    px(ctx, -1, 9, 9, 3, suitDark);
    px(ctx, 6, 9, 3, 3, boots);

    px(ctx, -8, 9, 7, 7, outline);
    px(ctx, -6, 10, 4, 5, suitDark);
    px(ctx, -4, 14, 4, 2, boots);
  }

  ctx.restore();
}

/**
 * Draws the layered parallax retro sky, moon/sun, drifting clouds, distant mountain/pagoda, and organic bamboo forest.
 */
export function drawRetroBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scrollPx: number,
  time: number,
  palette: BiomePalette,
  biome: BiomeId,
  moonOffsetY = 0
): void {
  // Stepped 16-bit sky gradient bands
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const bandY = Math.floor((h / bands) * i);
    const bandH = Math.ceil(h / bands) + 1;
    let color = palette.skyTop;
    if (t < 0.5) {
      color = lerpHex(palette.skyTop, palette.skyMid, t * 2);
    } else {
      color = lerpHex(palette.skyMid, palette.skyBottom, (t - 0.5) * 2);
    }
    px(ctx, 0, bandY, w, bandH, color);
  }

  // Crisp twinkling stars
  const starCount = biome === 'dusk' ? 16 : 36;
  for (let i = 0; i < starCount; i++) {
    const sx = ((i * 73 + 19) % Math.max(10, w - 10)) + 5;
    const sy = ((i * 41 + 11) % Math.max(10, Math.floor(h * 0.46))) + 8;
    const twinkle = Math.sin(time * 2.5 + i * 1.9);
    if (twinkle > -0.2) {
      const size = twinkle > 0.72 ? 2 : 1;
      px(ctx, sx, sy, size, size, palette.star);
    }
  }

  // Fast crisp harvest moon / blood moon (using smooth rounded arcs for software speed!)
  const moonX = Math.round(w * 0.5);
  const moonY = Math.round(h * 0.36 + moonOffsetY);
  const moonR = biome === 'crimson' ? 38 : 34;

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR + 15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 224, 150, 0.08)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR + 7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 224, 150, 0.14)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fillStyle = palette.sunRim;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR - 3, 0, Math.PI * 2);
  ctx.fillStyle = palette.sunCore;
  ctx.fill();

  if (biome === 'moonlit') {
    px(ctx, moonX - 11, moonY - 8, 8, 5, '#cbe4d5');
    px(ctx, moonX + 6, moonY + 4, 10, 6, '#cbe4d5');
    px(ctx, moonX - 4, moonY + 12, 6, 4, '#cbe4d5');
  }

  // Drifting flat retro clouds
  for (let i = 0; i < 4; i++) {
    const speed = 4 + i * 1.5;
    const cw = 48 + (i % 2) * 24;
    const cx = ((i * 120 + time * speed) % (w + cw + 40)) - cw;
    const cy = Math.round(h * (0.16 + (i % 3) * 0.12));
    px(ctx, cx, cy, cw, 5, palette.cloud);
    px(ctx, cx + 8, cy - 3, cw - 18, 4, palette.cloud);
    px(ctx, cx + 14, cy + 5, cw - 24, 2, palette.skyMid);
  }

  // Gentle vertical parallax on distant mountain & pagoda
  const mtShift = Math.min(34, Math.floor(scrollPx * 0.015));
  const horizonY = Math.round(h * 0.72 + mtShift);

  ctx.fillStyle = palette.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizonY + 10);
  ctx.lineTo(w * 0.16, horizonY - 22);
  ctx.lineTo(w * 0.28, horizonY - 58);
  ctx.lineTo(w * 0.36, horizonY - 58);
  ctx.lineTo(w * 0.52, horizonY - 6);
  ctx.lineTo(w * 0.72, horizonY - 36);
  ctx.lineTo(w * 0.88, horizonY - 12);
  ctx.lineTo(w, horizonY - 28);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Distant pagoda silhouette on right ridge
  drawPagodaSilhouette(ctx, Math.round(w * 0.76), horizonY - 28, palette.mountainNear);

  // Near rolling hills
  ctx.fillStyle = palette.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, horizonY + 26);
  ctx.lineTo(w * 0.22, horizonY + 10);
  ctx.lineTo(w * 0.48, horizonY + 32);
  ctx.lineTo(w * 0.78, horizonY + 14);
  ctx.lineTo(w, horizonY + 28);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Organic parallax bamboo forest stalks (no symmetric ladder look!)
  const bambooScroll = scrollPx * 0.26;
  const stalksFar = [
    { x: 0.07, w: 6, off: 0 },
    { x: 0.15, w: 5, off: 21 },
    { x: 0.24, w: 7, off: 12 },
    { x: 0.78, w: 6, off: 30 },
    { x: 0.86, w: 5, off: 8 },
    { x: 0.94, w: 7, off: 18 },
  ];
  for (const s of stalksFar) {
    const bx = Math.round(w * s.x);
    px(ctx, bx, 0, s.w, h, palette.bambooFar);
    const nodeOffset = (Math.floor(bambooScroll) + s.off) % 52;
    for (let ny = nodeOffset - 52; ny < h; ny += 52) {
      px(ctx, bx - 1, ny, s.w + 2, 2, palette.mountainNear);
    }
  }

  const bambooNearScroll = scrollPx * 0.5;
  const stalksNear = [
    { x: 0.025, w: 11, dir: 1, off: 10 },
    { x: 0.11, w: 8, dir: -1, off: 36 },
    { x: 0.90, w: 9, dir: 1, off: 22 },
    { x: 0.97, w: 12, dir: -1, off: 44 },
  ];
  for (const s of stalksNear) {
    const bx = Math.round(w * s.x);
    px(ctx, bx, 0, s.w, h, palette.bambooNear);
    px(ctx, bx + 1, 0, 2, h, palette.bambooFar); // subtle rim
    const nodeOffset = (Math.floor(bambooNearScroll) + s.off) % 68;
    for (let ny = nodeOffset - 68; ny < h; ny += 68) {
      px(ctx, bx - 1, ny, s.w + 2, 2, palette.skyTop);
      // Graceful diagonal bamboo leaf sprig on alternate nodes
      if ((Math.abs(ny + s.off) % 136) < 68) {
        const lx = s.dir === 1 ? bx + s.w : bx - 9;
        px(ctx, lx, ny - 4, 8, 2, palette.bambooNear);
        px(ctx, lx + s.dir * 3, ny - 2, 9, 2, palette.bambooNear);
        px(ctx, lx + s.dir * 6, ny, 7, 2, palette.bambooNear);
      }
    }
  }

  const fogBand = Math.round(h * 0.22);
  ctx.fillStyle = palette.fog;
  ctx.fillRect(0, h - fogBand, w, fogBand);
}

function drawPagodaSilhouette(ctx: CanvasRenderingContext2D, cx: number, baseY: number, color: string): void {
  px(ctx, cx - 10, baseY - 12, 20, 14, color);
  px(ctx, cx - 16, baseY - 14, 32, 3, color);
  px(ctx, cx - 12, baseY - 16, 24, 2, color);

  px(ctx, cx - 8, baseY - 24, 16, 8, color);
  px(ctx, cx - 13, baseY - 26, 26, 3, color);
  px(ctx, cx - 10, baseY - 28, 20, 2, color);

  px(ctx, cx - 6, baseY - 34, 12, 6, color);
  px(ctx, cx - 10, baseY - 36, 20, 3, color);
  px(ctx, cx - 1, baseY - 45, 2, 10, color);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

/**
 * Draws a crisp retro nameplate above a ninja's head during online play.
 */
export function drawNicknameTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  name: string,
  accentColor = '#ffd43b'
): void {
  const clean = name.trim().slice(0, 14);
  if (!clean) return;

  ctx.save();
  ctx.font = 'bold 6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(clean);
  const padX = 3;
  const boxW = Math.ceil(metrics.width) + padX * 2;
  const boxH = 10;
  const bx = Math.round(cx - boxW / 2);
  const by = Math.round(cy - boxH / 2);

  ctx.fillStyle = 'rgba(13, 8, 22, 0.84)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.fillStyle = accentColor;
  ctx.fillRect(bx, by + boxH - 1, boxW, 1);

  ctx.fillStyle = '#0d0814';
  ctx.fillText(clean, Math.round(cx + 1), Math.round(cy + 0.5));
  ctx.fillStyle = accentColor;
  ctx.fillText(clean, Math.round(cx), Math.round(cy));
  ctx.restore();
}
