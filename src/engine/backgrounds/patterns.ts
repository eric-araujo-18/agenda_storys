/**
 * Fundos procedurais. Cada padrão desenha em um canvas 1080 × 1920 usando uma
 * paleta editável e uma semente fixa — o resultado é idêntico na prévia e na
 * exportação, funciona offline e não depende de imagens de terceiros.
 */
import { withAlpha } from '../../lib/color';

type Ctx = CanvasRenderingContext2D;
type Painter = (ctx: Ctx, W: number, H: number, p: string[], rand: () => number) => void;

export interface PatternDef {
  id: string;
  name: string;
  /** Rótulos das cores da paleta, na ordem. */
  colors: string[];
  paint: Painter;
}

/* ----------------------------- utilitários ------------------------------ */

function vgrad(ctx: Ctx, W: number, H: number, c1: string, c2: string, angle = 180) {
  const rad = ((angle - 90) * Math.PI) / 180;
  const cx = W / 2;
  const cy = H / 2;
  const len = Math.abs(W * Math.cos(rad)) / 2 + Math.abs(H * Math.sin(rad)) / 2;
  const g = ctx.createLinearGradient(
    cx - Math.cos(rad) * len,
    cy - Math.sin(rad) * len,
    cx + Math.cos(rad) * len,
    cy + Math.sin(rad) * len,
  );
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, r: number, points = 5, inner = 0.45, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / points;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.78, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.78, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.closePath();
  ctx.fill();
}

function snowflake(ctx: Ctx, x: number, y: number, r: number, color: string, width: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function grain(ctx: Ctx, W: number, H: number, amount: number, rand: () => number) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

/** Ruído de valor suave (para mármore). */
function makeNoise(rand: () => number, size = 64) {
  const grid = new Float32Array(size * size).map(() => rand());
  const at = (x: number, y: number) => grid[((y % size) + size) % size * size + (((x % size) + size) % size)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = smooth(x - xi);
    const ty = smooth(y - yi);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

function scatter(
  W: number,
  H: number,
  count: number,
  rand: () => number,
  avoidCenter = 0,
): Array<{ x: number; y: number; t: number }> {
  const out: Array<{ x: number; y: number; t: number }> = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 20) {
    const x = rand() * W;
    const y = rand() * H;
    if (avoidCenter > 0) {
      const dx = (x - W / 2) / (W * avoidCenter);
      const dy = (y - H / 2) / (H * avoidCenter);
      if (dx * dx + dy * dy < 1) continue;
    }
    out.push({ x, y, t: rand() });
  }
  return out;
}

const pick = <T,>(arr: T[], rand: () => number) => arr[Math.floor(rand() * arr.length) % arr.length];

/* ------------------------------- padrões -------------------------------- */

const dots: Painter = (ctx, W, H, p) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = withAlpha(p[1], 0.35);
  const step = 54;
  for (let y = step / 2, row = 0; y < H; y += step, row++) {
    for (let x = (row % 2 ? step / 2 : 0) + step / 4; x < W; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

const grid: Painter = (ctx, W, H, p) => {
  vgrad(ctx, W, H, p[0], p[1]);
  ctx.strokeStyle = withAlpha(p[2], 0.14);
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  glow(ctx, W * 0.85, H * 0.08, 520, p[2], 0.35);
  glow(ctx, W * 0.1, H * 0.95, 560, p[2], 0.25);
};

const diagonal: Painter = (ctx, W, H, p) => {
  vgrad(ctx, W, H, p[0], p[1], 160);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-35 * Math.PI) / 180);
  ctx.fillStyle = withAlpha(p[2], 0.08);
  for (let x = -H * 1.2; x < H * 1.2; x += 90) ctx.fillRect(x, -H * 1.2, 36, H * 2.4);
  ctx.restore();
  ctx.fillStyle = p[3];
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);
};

const paper: Painter = (ctx, W, H, p, rand) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 14, rand);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, withAlpha(p[1], 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
};

const linen: Painter = (ctx, W, H, p, rand) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 3) {
    ctx.strokeStyle = withAlpha(p[1], 0.04 + rand() * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let x = 0; x < W; x += 3) {
    ctx.strokeStyle = withAlpha(p[1], 0.03 + rand() * 0.06);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
};

const marble: Painter = (ctx, W, H, p, rand) => {
  const s = 4;
  const w = Math.ceil(W / s);
  const h = Math.ceil(H / s);
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const sctx = small.getContext('2d')!;
  const img = sctx.createImageData(w, h);
  const noise = makeNoise(rand);
  const base = hexToRgb(p[0]);
  const vein = hexToRgb(p[1]);
  const vein2 = hexToRgb(p[2] ?? p[1]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let turb = 0;
      let amp = 1;
      let f = 0.012;
      for (let o = 0; o < 5; o++) {
        turb += noise(x * f * 4, y * f * 4) * amp;
        amp *= 0.5;
        f *= 2;
      }
      const v = Math.abs(Math.sin((x * 0.9 + y * 0.6) * 0.035 + turb * 7));
      const veinStrength = Math.pow(1 - v, 9);
      const fine = Math.pow(1 - Math.abs(Math.sin((x * 0.3 - y * 0.8) * 0.05 + turb * 11)), 18) * 0.5;
      const i = (y * w + x) * 4;
      img.data[i] = base.r + (vein.r - base.r) * veinStrength + (vein2.r - base.r) * fine;
      img.data[i + 1] = base.g + (vein.g - base.g) * veinStrength + (vein2.g - base.g) * fine;
      img.data[i + 2] = base.b + (vein.b - base.b) * veinStrength + (vein2.b - base.b) * fine;
      img.data[i + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, W, H);
  grain(ctx, W, H, 6, rand);
};

const blobs: Painter = (ctx, W, H, p, rand) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  const colors = p.slice(1);
  for (let i = 0; i < 7; i++) {
    const x = rand() * W;
    const y = (i / 6) * H + (rand() - 0.5) * 300;
    glow(ctx, x, y, 420 + rand() * 380, colors[i % colors.length], 0.75);
  }
  grain(ctx, W, H, 8, rand);
};

const waves: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const layers = [p[2], p[3], p[2], p[3]];
  layers.forEach((c, i) => {
    const baseY = H - 120 - i * 70;
    const amp = 40 + rand() * 30;
    const freq = 0.004 + rand() * 0.003;
    const phase = rand() * Math.PI * 2;
    ctx.fillStyle = withAlpha(c, 0.18 + i * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, baseY + Math.sin(x * freq + phase) * amp);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });
  layers.slice(0, 2).forEach((c, i) => {
    const baseY = 110 + i * 60;
    const amp = 30 + rand() * 20;
    const freq = 0.005 + rand() * 0.002;
    const phase = rand() * Math.PI * 2;
    ctx.fillStyle = withAlpha(c, 0.16 + i * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, baseY + Math.sin(x * freq + phase) * amp);
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fill();
  });
};

const geometric: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1], 170);
  const colors = p.slice(2);
  for (let i = 0; i < 26; i++) {
    const edge = rand();
    const x = edge < 0.5 ? (rand() < 0.5 ? rand() * 260 : W - rand() * 260) : rand() * W;
    const y = edge < 0.5 ? rand() * H : rand() < 0.5 ? rand() * 300 : H - rand() * 300;
    const s = 80 + rand() * 260;
    const a = rand() * Math.PI * 2;
    ctx.fillStyle = withAlpha(pick(colors, rand), 0.12 + rand() * 0.25);
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const ang = a + (k * Math.PI * 2) / 3;
      const px = x + Math.cos(ang) * s;
      const py = y + Math.sin(ang) * s;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
};

const frame: Painter = (ctx, W, H, p) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  // Moldura dupla com losangos nos cantos. (Quadrados cheios nos cantos pareciam
  // as alças de seleção do editor, como se a arte tivesse saído "selecionada".)
  ctx.strokeStyle = p[1];
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.fillStyle = p[2];
  const s = 14;
  for (const [x, y] of [
    [44, 44],
    [W - 44, 44],
    [44, H - 44],
    [W - 44, H - 44],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
  }
};

const luxury: Painter = (ctx, W, H, p, rand) => {
  const g = ctx.createRadialGradient(W / 2, H * 0.4, 100, W / 2, H / 2, H * 0.8);
  g.addColorStop(0, p[0]);
  g.addColorStop(1, p[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const gold = ctx.createLinearGradient(0, 0, W, H);
  gold.addColorStop(0, p[2]);
  gold.addColorStop(0.5, p[3] ?? p[2]);
  gold.addColorStop(1, p[2]);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(62, 62, W - 124, H - 124);
  ctx.fillStyle = gold;
  for (const [x, y] of [
    [46, 46],
    [W - 46, 46],
    [46, H - 46],
    [W - 46, H - 46],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-12, -12, 24, 24);
    ctx.restore();
  }
  for (let i = 0; i < 70; i++) {
    const x = rand() * W;
    const y = rand() * H;
    ctx.fillStyle = withAlpha(p[3] ?? p[2], 0.15 + rand() * 0.5);
    star(ctx, x, y, 2 + rand() * 5, 4, 0.35, 0);
  }
};

const bokeh: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 30 + rand() * 120;
    glow(ctx, x, y, r, pick(colors, rand), 0.12 + rand() * 0.35);
  }
};

const stars: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = withAlpha('#ffffff', 0.15 + rand() * 0.75);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 0.6 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 16; i++) {
    const x = rand() * W;
    const y = rand() * H;
    glow(ctx, x, y, 40, p[2], 0.4);
    ctx.fillStyle = p[2];
    star(ctx, x, y, 10 + rand() * 14, 4, 0.22, 0);
  }
};

const snow: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = withAlpha(p[2], 0.25 + rand() * 0.6);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 2 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of scatter(W, H, 22, rand, 0.42)) {
    snowflake(ctx, s.x, s.y, 22 + s.t * 40, withAlpha(p[2], 0.55 + s.t * 0.4), 3 + s.t * 3);
  }
};

const christmas: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = withAlpha('#ffffff', 0.15 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 1.5 + rand() * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const colors = [p[2], p[3], p[4] ?? p[2]];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = 70 + (i * (W - 140)) / (n - 1) + (rand() - 0.5) * 30;
    const len = 90 + rand() * 150;
    const r = 30 + rand() * 22;
    ctx.strokeStyle = withAlpha(p[4] ?? '#f5d27a', 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, len);
    ctx.stroke();
    ctx.fillStyle = p[4] ?? '#f5d27a';
    ctx.fillRect(x - 10, len - 4, 20, 14);
    const c = colors[i % colors.length];
    const g = ctx.createRadialGradient(x - r * 0.35, len + r * 0.65, r * 0.1, x, len + r + 8, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, c);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, len + r + 8, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // pinheiros estilizados no rodapé
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * W + (rand() - 0.5) * 60;
    const h = 160 + rand() * 160;
    const w = h * 0.55;
    ctx.fillStyle = withAlpha(p[5] ?? '#0b3d2e', 0.85);
    ctx.beginPath();
    ctx.moveTo(x, H - h);
    ctx.lineTo(x - w / 2, H);
    ctx.lineTo(x + w / 2, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = p[4] ?? '#f5d27a';
  for (const s of scatter(W, H, 10, rand, 0.45)) star(ctx, s.x, s.y, 8 + s.t * 12);
};

const fireworks: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  const centers = [
    [W * 0.18, H * 0.1],
    [W * 0.82, H * 0.14],
    [W * 0.12, H * 0.86],
    [W * 0.88, H * 0.9],
    [W * 0.5, H * 0.04],
  ];
  centers.forEach(([cx, cy], i) => {
    const c = colors[i % colors.length];
    glow(ctx, cx, cy, 200, c, 0.35);
    const rays = 26;
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 + rand() * 0.1;
      const r1 = 40 + rand() * 20;
      const r2 = 150 + rand() * 70;
      ctx.strokeStyle = withAlpha(c, 0.85);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r2 + 12), cy + Math.sin(a) * (r2 + 12), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = withAlpha(pick(colors, rand), 0.5 + rand() * 0.5);
    ctx.save();
    ctx.translate(rand() * W, rand() * H);
    ctx.rotate(rand() * Math.PI);
    ctx.fillRect(-4, -8, 8, 16);
    ctx.restore();
  }
};

const confetti: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  for (let i = 0; i < 220; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const c = pick(colors, rand);
    const kind = rand();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = withAlpha(c, 0.75 + rand() * 0.25);
    ctx.strokeStyle = ctx.fillStyle;
    if (kind < 0.45) ctx.fillRect(-6, -12, 12, 24);
    else if (kind < 0.8) {
      ctx.beginPath();
      ctx.arc(0, 0, 6 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, 0);
      ctx.bezierCurveTo(-15, -20, 0, 20, 15, 0);
      ctx.bezierCurveTo(22, -10, 28, -6, 32, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
};

const hearts: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  for (const s of scatter(W, H, 55, rand, 0.3)) {
    ctx.fillStyle = withAlpha(pick(colors, rand), 0.25 + s.t * 0.6);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((rand() - 0.5) * 0.8);
    heart(ctx, 0, -30, 30 + s.t * 70);
    ctx.restore();
  }
};

function flower(ctx: Ctx, x: number, y: number, r: number, petal: string, center: string, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.34, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function leaf(ctx: Ctx, x: number, y: number, len: number, color: string, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -len / 2);
  ctx.quadraticCurveTo(len * 0.38, 0, 0, len / 2);
  ctx.quadraticCurveTo(-len * 0.38, 0, 0, -len / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -len / 2);
  ctx.lineTo(0, len / 2);
  ctx.stroke();
  ctx.restore();
}

const flowers: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const petals = [p[2], p[3]];
  const clusters = [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
    [W, H * 0.5],
  ];
  clusters.forEach(([cx, cy], ci) => {
    const n = ci === 4 ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 380;
      const y = cy + (rand() - 0.5) * 380;
      leaf(ctx, x + 40, y + 30, 70 + rand() * 50, withAlpha(p[5] ?? '#86efac', 0.85), rand() * Math.PI * 2);
      flower(ctx, x, y, 40 + rand() * 50, withAlpha(pick(petals, rand), 0.9), p[4] ?? '#fde68a', rand() * Math.PI);
    }
  });
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = withAlpha(pick(petals, rand), 0.35);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 3 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
};

const leaves: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  for (const s of scatter(W, H, 48, rand, 0.36)) {
    leaf(ctx, s.x, s.y, 60 + s.t * 90, withAlpha(pick(colors, rand), 0.55 + s.t * 0.4), rand() * Math.PI * 2);
  }
};

const summer: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  glow(ctx, W * 0.8, H * 0.1, 420, p[2], 0.55);
  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.arc(W * 0.8, H * 0.1, 120, 0, Math.PI * 2);
  ctx.fill();
  const layers = [p[3], p[4] ?? p[3], p[3]];
  layers.forEach((c, i) => {
    const baseY = H - 300 + i * 90;
    const amp = 30 + rand() * 20;
    const phase = rand() * Math.PI * 2;
    ctx.fillStyle = withAlpha(c, 0.55 + i * 0.15);
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, baseY + Math.sin(x * 0.008 + phase) * amp);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });
};

const bunting: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = withAlpha('#ffffff', 0.08 + rand() * 0.12);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 4 + rand() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const colors = p.slice(2);
  const rows = [
    { y: 40, sag: 120 },
    { y: 170, sag: 90 },
    { y: H - 230, sag: 90 },
  ];
  rows.forEach((row, ri) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = -20 + t * (W + 40);
      const y = row.y + Math.sin(t * Math.PI) * row.sag;
      pts.push([x, y]);
    }
    ctx.strokeStyle = withAlpha('#3f2d20', 0.7);
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      ctx.fillStyle = colors[(i + ri) % colors.length];
      ctx.beginPath();
      ctx.moveTo(x1 + 4, y1);
      ctx.lineTo(x2 - 4, y2);
      ctx.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 70);
      ctx.closePath();
      ctx.fill();
    }
  });
};

const easter: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  const colors = p.slice(2);
  for (const s of scatter(W, H, 16, rand, 0.42)) {
    const rx = 34 + s.t * 30;
    const ry = rx * 1.3;
    const c = pick(colors, rand);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((rand() - 0.5) * 0.7);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = -rx; x <= rx; x += 14) ctx.lineTo(x, -ry * 0.15 + ((x / 14) % 2 ? -10 : 10));
    ctx.stroke();
    ctx.beginPath();
    for (let x = -rx; x <= rx; x += 14) ctx.lineTo(x, ry * 0.3 + ((x / 14) % 2 ? -8 : 8));
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = withAlpha(pick(colors, rand), 0.3);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 3 + rand() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
};

function bat(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(-20, -15, -50, -10);
  ctx.quadraticCurveTo(-42, 0, -48, 12);
  ctx.quadraticCurveTo(-30, 4, -24, 18);
  ctx.quadraticCurveTo(-12, 8, 0, 22);
  ctx.quadraticCurveTo(12, 8, 24, 18);
  ctx.quadraticCurveTo(30, 4, 48, 12);
  ctx.quadraticCurveTo(42, 0, 50, -10);
  ctx.quadraticCurveTo(20, -15, 0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const halloween: Painter = (ctx, W, H, p, rand) => {
  vgrad(ctx, W, H, p[0], p[1]);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = withAlpha('#ffffff', 0.1 + rand() * 0.5);
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 0.8 + rand() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, W * 0.78, H * 0.12, 360, p[2], 0.5);
  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.12, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p[3];
  for (const s of scatter(W, H * 0.3, 9, rand)) bat(ctx, s.x, s.y + 20, 60 + s.t * 80);
  for (const s of scatter(W, H, 5, rand, 0.48)) bat(ctx, s.x, Math.max(H * 0.75, s.y), 50 + s.t * 50);
  // abóboras no rodapé
  for (let i = 0; i < 3; i++) {
    const x = W * (0.15 + i * 0.35);
    const y = H - 70;
    const r = 70 + rand() * 30;
    ctx.fillStyle = p[4] ?? '#f97316';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.ellipse(x + k * r * 0.45, y, r * 0.55, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#365314';
    ctx.fillRect(x - 6, y - r * 0.85, 12, 26);
  }
};

const blackfriday: Painter = (ctx, W, H, p, rand) => {
  ctx.fillStyle = p[0];
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = withAlpha(p[1], 0.06);
  for (let i = 0; i < 400; i++) ctx.fillRect(rand() * W, rand() * H, 3, 3);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-12 * Math.PI) / 180);
  ctx.fillStyle = p[2];
  ctx.fillRect(-W, -H * 0.62, W * 2, 90);
  ctx.fillRect(-W, H * 0.55, W * 2, 90);
  ctx.fillStyle = p[0];
  for (let x = -W; x < W; x += 80) {
    ctx.fillRect(x, -H * 0.62 + 20, 40, 50);
    ctx.fillRect(x + 40, H * 0.55 + 20, 40, 50);
  }
  ctx.restore();
  glow(ctx, W / 2, H / 2, 700, p[3] ?? p[2], 0.12);
};

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export const PATTERNS: PatternDef[] = [
  { id: 'dots', name: 'Bolinhas', colors: ['Fundo', 'Bolinhas'], paint: dots },
  { id: 'grid', name: 'Grade', colors: ['Topo', 'Base', 'Linhas'], paint: grid },
  { id: 'diagonal', name: 'Listras', colors: ['Topo', 'Base', 'Listras', 'Faixas'], paint: diagonal },
  { id: 'paper', name: 'Papel', colors: ['Papel', 'Bordas'], paint: paper },
  { id: 'linen', name: 'Linho', colors: ['Base', 'Fios'], paint: linen },
  { id: 'marble', name: 'Mármore', colors: ['Base', 'Veios', 'Veios finos'], paint: marble },
  { id: 'blobs', name: 'Manchas suaves', colors: ['Base', 'Cor 1', 'Cor 2', 'Cor 3'], paint: blobs },
  { id: 'waves', name: 'Ondas', colors: ['Topo', 'Base', 'Onda 1', 'Onda 2'], paint: waves },
  { id: 'geometric', name: 'Geométrico', colors: ['Topo', 'Base', 'Cor 1', 'Cor 2', 'Cor 3'], paint: geometric },
  { id: 'frame', name: 'Moldura', colors: ['Fundo', 'Moldura', 'Cantos'], paint: frame },
  { id: 'luxury', name: 'Luxo', colors: ['Centro', 'Bordas', 'Dourado', 'Brilho'], paint: luxury },
  { id: 'bokeh', name: 'Luzes', colors: ['Topo', 'Base', 'Luz 1', 'Luz 2'], paint: bokeh },
  { id: 'stars', name: 'Estrelas', colors: ['Topo', 'Base', 'Brilhos'], paint: stars },
  { id: 'snow', name: 'Neve', colors: ['Topo', 'Base', 'Neve'], paint: snow },
  {
    id: 'christmas',
    name: 'Natal',
    colors: ['Topo', 'Base', 'Bola 1', 'Bola 2', 'Dourado', 'Pinheiros'],
    paint: christmas,
  },
  { id: 'fireworks', name: 'Fogos', colors: ['Topo', 'Base', 'Fogos 1', 'Fogos 2', 'Fogos 3'], paint: fireworks },
  {
    id: 'confetti',
    name: 'Confete',
    colors: ['Topo', 'Base', 'Cor 1', 'Cor 2', 'Cor 3', 'Cor 4'],
    paint: confetti,
  },
  { id: 'hearts', name: 'Corações', colors: ['Topo', 'Base', 'Cor 1', 'Cor 2'], paint: hearts },
  {
    id: 'flowers',
    name: 'Flores',
    colors: ['Topo', 'Base', 'Pétala 1', 'Pétala 2', 'Miolo', 'Folhas'],
    paint: flowers,
  },
  { id: 'leaves', name: 'Folhas', colors: ['Topo', 'Base', 'Folha 1', 'Folha 2', 'Folha 3'], paint: leaves },
  { id: 'summer', name: 'Sol e mar', colors: ['Céu', 'Horizonte', 'Sol', 'Mar', 'Mar claro'], paint: summer },
  {
    id: 'bunting',
    name: 'Bandeirinhas',
    colors: ['Topo', 'Base', 'Cor 1', 'Cor 2', 'Cor 3', 'Cor 4'],
    paint: bunting,
  },
  { id: 'easter', name: 'Ovos', colors: ['Topo', 'Base', 'Cor 1', 'Cor 2', 'Cor 3'], paint: easter },
  {
    id: 'halloween',
    name: 'Halloween',
    colors: ['Topo', 'Base', 'Lua', 'Morcegos', 'Abóboras'],
    paint: halloween,
  },
  {
    id: 'blackfriday',
    name: 'Black Friday',
    colors: ['Fundo', 'Textura', 'Faixas', 'Brilho'],
    paint: blackfriday,
  },
];

export function getPattern(id: string): PatternDef {
  return PATTERNS.find((p) => p.id === id) ?? PATTERNS[0];
}
