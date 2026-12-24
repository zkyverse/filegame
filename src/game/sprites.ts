import { BiomeId, BranchStyle, Side } from './types';
import { NinjaSkinId, getNinjaSkin } from './skins';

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
 * Draws special headgear ornaments (Santa reindeer antlers, dragon horns, Shogun crown).
 */
function drawSkinHeadgear(
  ctx: CanvasRenderingContext2D,
  feature: 'antlers' | 'dragon' | 'celestial' | undefined,
  offsetY: number,
  outline: string,
  flashWhite: boolean,
  time: number
): void {
  if (!feature || flashWhite) return;

  if (feature === 'antlers') {
    // Festive Santa white pom-pom trim over headband
    px(ctx, -7, -11 + offsetY, 14, 2, '#f8f9fa');
    px(ctx, -5, -13 + offsetY, 10, 2, '#c92a2a');
    px(ctx, -2, -15 + offsetY, 4, 2, '#f8f9fa');

    // Left reindeer antler (tanduk rusa)
    px(ctx, -9, -18 + offsetY, 4, 8, outline);
    px(ctx, -8, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, -12, -17 + offsetY, 4, 3, outline);
    px(ctx, -11, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, -10, -21 + offsetY, 3, 4, outline);
    px(ctx, -9, -20 + offsetY, 1, 3, '#e8bc8e');

    // Right reindeer antler (tanduk rusa)
    px(ctx, 5, -18 + offsetY, 4, 8, outline);
    px(ctx, 6, -17 + offsetY, 2, 7, '#a66b3c');
    px(ctx, 8, -17 + offsetY, 4, 3, outline);
    px(ctx, 8, -16 + offsetY, 3, 2, '#d49a6a');
    px(ctx, 7, -21 + offsetY, 3, 4, outline);
    px(ctx, 8, -20 + offsetY, 1, 3, '#e8bc8e');
  } else if (feature === 'dragon') {
    // Fiery crimson/gold dragon horns
    px(ctx, -8, -15 + offsetY, 3, 5, outline);
    px(ctx, -7, -14 + offsetY, 2, 4, '#ff922b');
    px(ctx, -9, -17 + offsetY, 2, 3, '#ffd43b');
    px(ctx, 5, -15 + offsetY, 3, 5, outline);
    px(ctx, 5, -14 + offsetY, 2, 4, '#ff922b');
    px(ctx, 7, -17 + offsetY, 2, 3, '#ffd43b');
  } else if (feature === 'celestial') {
    // Subtle shimmering golden celestial aura
    const pulse = 0.16 + 0.08 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(255, 212, 59, ${pulse.toFixed(2)})`;
    ctx.fillRect(-11, -18 + offsetY, 22, 36);

    // Golden Shogun crescent crown (kuwagata)
    px(ctx, -9, -16 + offsetY, 18, 3, outline);
    px(ctx, -8, -15 + offsetY, 16, 2, '#ffd43b');
    px(ctx, -10, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, 7, -19 + offsetY, 3, 5, '#f59f00');
    px(ctx, -2, -20 + offsetY, 4, 6, '#fff9db');
    px(ctx, -1, -18 + offsetY, 2, 3, '#ff6b6b');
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
  skinId: NinjaSkinId = 'default'
): void {
  const skinDef = getNinjaSkin(skinId);
  const p = skinDef.palette;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rotation !== 0) ctx.rotate(rotation);

  const flipX = side === 'right' ? -1 : 1;
  ctx.scale(flipX * scaleX * 1.12, scaleY * 1.12);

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

  if (pose === 'idle') {
    // Upright heroic lobby stance (feet planted straight on ground, NOT gripping trunk)
    px(ctx, -10, -15 + breath, 4, 3, trim);
    px(ctx, -9, -12 + breath, 3, 6, steel);
    px(ctx, -7, -6 + breath, 3, 5, steel);

    drawSkinHeadgear(ctx, skinDef.specialFeature, breath, outline, flashWhite, time);

    // Outer head & torso silhouette
    px(ctx, -8, -12 + breath, 16, 13, outline);
    px(ctx, -7, 0 + breath, 14, 11, outline);

    // Head hood & crisp rim light
    px(ctx, -6, -10 + breath, 12, 9, suitDark);
    px(ctx, -6, -10 + breath, 3, 8, suitRim);

    // Headband
    px(ctx, -7, -7 + breath, 14, 3, band);
    px(ctx, -6, -7 + breath, 7, 1, bandLight);

    // Calm focused shinobi eyes
    px(ctx, -3, -4 + breath, 8, 3, skin);
    px(ctx, -1, -3 + breath, 2, 2, eye);
    px(ctx, 2, -3 + breath, 2, 2, eye);

    // Upright torso & sash belt
    px(ctx, -5, 1 + breath, 10, 9, suitMid);
    px(ctx, -5, 1 + breath, 2, 8, suitRim);
    px(ctx, -5, 6 + breath, 10, 2, belt);
    if (skinDef.id === 'natal2026' && !flashWhite) {
      px(ctx, -1, 6 + breath, 2, 2, '#ffd43b'); // Santa buckle
      px(ctx, -5, 1 + breath, 10, 2, '#f8f9fa'); // Fur collar
    }

    // Relaxed arms straight down at sides
    px(ctx, -8, 1 + breath, 3, 8, outline);
    px(ctx, -7, 2 + breath, 2, 5, suitMid);
    px(ctx, -7, 7 + breath, 2, 2, skin);

    px(ctx, 5, 1 + breath, 3, 8, outline);
    px(ctx, 5, 2 + breath, 2, 5, suitMid);
    px(ctx, 5, 7 + breath, 2, 2, skin);

    // Both legs standing straight and planted firmly on the grass
    px(ctx, -6, 10, 5, 7, outline);
    px(ctx, -5, 10, 3, 5, suitDark);
    px(ctx, -5, 15, 4, 2, boots);

    px(ctx, 1, 10, 5, 7, outline);
    px(ctx, 2, 10, 3, 5, suitDark);
    px(ctx, 2, 15, 4, 2, boots);
  } else if (pose === 'ko') {
    drawSkinHeadgear(ctx, skinDef.specialFeature, 0, outline, flashWhite, time);
    px(ctx, -9, -12, 18, 22, outline);
    px(ctx, -7, -10, 14, 10, suitDark);
    px(ctx, -6, -6, 12, 4, band);
    px(ctx, -4, -5, 8, 3, skin);
    px(ctx, -2, -4, 1, 1, eye);
    px(ctx, 1, -4, 1, 1, eye);
    px(ctx, -7, 0, 14, 8, suitMid);
    px(ctx, -5, 2, 10, 2, belt);
    px(ctx, -9, 7, 5, 5, suitDark);
    px(ctx, 4, 7, 5, 5, suitDark);
  } else if (pose === 'leap') {
    drawSkinHeadgear(ctx, skinDef.specialFeature, 1, outline, flashWhite, time);
    px(ctx, -10, -11, 20, 21, outline);
    px(ctx, -8, -9, 15, 11, suitDark);
    px(ctx, -7, -5, 13, 3, band);
    px(ctx, -4, -4, 9, 3, skin);
    px(ctx, 1, -3, 2, 2, eye);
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

    drawSkinHeadgear(ctx, skinDef.specialFeature, breath, outline, flashWhite, time);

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

    // Torso & belt
    px(ctx, -6, 1 + breath, 12, 8, suitMid);
    px(ctx, -6, 1 + breath, 3, 7, suitRim);
    px(ctx, -6, 5 + breath, 12, 2, belt);
    if (skinDef.id === 'natal2026' && !flashWhite) {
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
