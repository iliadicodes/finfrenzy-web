// Generates assets/og-banner.jpg — a 1200x630 social thumbnail with the shark
// composited IN FRONT of big, bubbly, game-style "FINFRENZY" lettering.
//
// Pipeline:
//   1. Cut the shark out of hero.jpg by keying the teal water (protecting a
//      central region where the shark lives), feather the mask -> transparent shark.
//   2. Compose: ocean background -> bubbly FINFRENZY wordmark -> shark on top
//      -> tagline + "NOW IN OPEN BETA" badge.
// Run: node scripts/make-og.cjs
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const W = 1200, H = 630;
const ASSETS = path.join(__dirname, '..', 'assets');
const OUT = path.join(ASSETS, 'og-banner.jpg');

// ---------- Step 1: build a transparent shark cutout from hero.jpg ----------
async function makeSharkCutout() {
  const src = await loadImage(path.join(ASSETS, 'hero.jpg'));
  const sw = src.width, sh = src.height;
  const c = createCanvas(sw, sh);
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, sw, sh);
  const d = img.data;

  // Shark occupies roughly the center of the art. Protect an ellipse so dark
  // shark details near the center are never keyed out. Keep it tight so we
  // don't drag a box of teal water along with the shark.
  const ecx = sw * 0.52, ecy = sh * 0.52;
  const erx = sw * 0.34, ery = sh * 0.32;

  // "teal water" test: low red, green & blue clearly present, blue-ish/green-ish.
  // Shark body is light blue-grey (high red too), outline is dark but inside the
  // protected ellipse.
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];

      // normalized distance from the protective ellipse (<=1 => inside)
      const nx = (x - ecx) / erx, ny = (y - ecy) / ery;
      const inside = nx * nx + ny * ny;

      // Water-ness: teal water has red much lower than green & blue.
      const isTealWater = r < 70 && g > 40 && b > 55 && (g - r) > 25 && (b - r) > 25;
      // Dark murky water (bottom/center outside shark)
      const isDarkWater = r < 45 && g < 90 && b < 120 && (g + b) > r * 2;

      let alpha = 255;
      if (inside > 1.0) {
        // Outside the shark ellipse: freely remove water.
        if (isTealWater || isDarkWater) alpha = 0;
      } else {
        // Inside the shark zone: remove teal/dark water aggressively toward the
        // edges so we don't keep a box of background around the shark.
        const edgeiness = inside; // 0 center -> 1 at ellipse edge
        if ((isTealWater || isDarkWater) && edgeiness > 0.35) alpha = 0;
      }
      d[i + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Feather: blur the alpha a touch for softer edges.
  const soft = createCanvas(sw, sh);
  const sctx = soft.getContext('2d');
  sctx.filter = 'blur(1.2px)';
  sctx.drawImage(c, 0, 0);
  sctx.filter = 'none';

  // Radial vignette on alpha: fade out any leftover background box toward the
  // corners so residual teal melts into the banner instead of a hard rectangle.
  const vign = sctx.getImageData(0, 0, sw, sh);
  const vd = vign.data;
  const vcx = sw * 0.52, vcy = sh * 0.52;
  const vrx = sw * 0.46, vry = sh * 0.46;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      if (vd[i + 3] === 0) continue;
      const nx = (x - vcx) / vrx, ny = (y - vcy) / vry;
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (dist > 0.82) {
        const f = Math.max(0, 1 - (dist - 0.82) / 0.28);
        vd[i + 3] = Math.round(vd[i + 3] * f);
      }
    }
  }
  sctx.putImageData(vign, 0, 0);
  return soft;
}

// ---------- bubbly wordmark ----------
function drawBubblyTitle(ctx, text, cx, cy, fontPx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${fontPx}px "Arial Black", Arial, sans-serif`;
  ctx.lineJoin = 'round';

  // 1) Thick dark outer outline (two passes for a fat rounded edge)
  ctx.lineWidth = fontPx * 0.26;
  ctx.strokeStyle = '#06313f';
  ctx.strokeText(text, cx, cy);
  ctx.lineWidth = fontPx * 0.18;
  ctx.strokeStyle = '#0b4a63';
  ctx.strokeText(text, cx, cy);

  // 2) White keyline just inside the dark outline
  ctx.lineWidth = fontPx * 0.09;
  ctx.strokeStyle = '#eafff8';
  ctx.strokeText(text, cx, cy);

  // 3) Glossy body fill: cyan -> deep blue vertical gradient
  const g = ctx.createLinearGradient(0, cy - fontPx * 0.55, 0, cy + fontPx * 0.55);
  g.addColorStop(0.0, '#8fe8ff');
  g.addColorStop(0.45, '#35b6f0');
  g.addColorStop(0.55, '#1f9fe0');
  g.addColorStop(1.0, '#0b6fb0');
  ctx.fillStyle = g;
  ctx.fillText(text, cx, cy);

  // 4) Top highlight sheen (clip to upper half of the glyphs)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, cy - fontPx * 0.62, W, fontPx * 0.42);
  ctx.clip();
  const sheen = ctx.createLinearGradient(0, cy - fontPx * 0.6, 0, cy - fontPx * 0.15);
  sheen.addColorStop(0, 'rgba(255,255,255,0.85)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fillText(text, cx, cy);
  ctx.restore();

  ctx.restore();
}

function drawBubble(ctx, x, y, r, a) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

(async () => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // --- Background: deep-ocean vertical gradient ---
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a6f93');
  bg.addColorStop(0.5, '#064b67');
  bg.addColorStop(1, '#042736');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // light rays from top
  ctx.save();
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 180;
    ctx.beginPath();
    ctx.moveTo(x, -50);
    ctx.lineTo(x + 70, -50);
    ctx.lineTo(x + 260, H + 50);
    ctx.lineTo(x + 150, H + 50);
    ctx.closePath();
    ctx.fillStyle = '#bff0ff';
    ctx.fill();
  }
  ctx.restore();

  // scattered bubbles behind the text
  const seeds = [[90,120,22],[160,420,14],[300,520,10],[1050,140,26],[1120,380,16],
                 [980,540,12],[520,90,12],[720,560,18],[60,300,10],[1140,560,10]];
  for (const [x, y, r] of seeds) drawBubble(ctx, x, y, r, 0.5);

  // --- Big bubbly FINFRENZY (centered vertically-ish; shark overlaps lower half) ---
  drawBubblyTitle(ctx, 'FINFRENZY', W / 2, H * 0.44, 158);

  // --- Shark cutout ON TOP of the letters ---
  const shark = await makeSharkCutout();
  // Smaller + shifted right so the full word stays readable; the shark's nose
  // crosses the back half of the wordmark for depth.
  const targetW = W * 0.68;
  const s = targetW / shark.width;
  const drawW = shark.width * s, drawH = shark.height * s;
  const sx = W * 0.40;              // push right of center
  const sy = H * 0.30 - drawH * 0.22;
  ctx.drawImage(shark, sx, sy, drawW, drawH);

  // --- bottom scrim for tagline/badge legibility ---
  const scrim = ctx.createLinearGradient(0, H * 0.62, 0, H);
  scrim.addColorStop(0, 'rgba(4,35,48,0)');
  scrim.addColorStop(1, 'rgba(4,35,48,0.9)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // --- Tagline ---
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.fillText('Eat. Grow. Dominate the Reef.', W / 2, H - 78);
  ctx.restore();

  // --- NOW IN OPEN BETA badge ---
  ctx.font = 'bold 29px Arial, sans-serif';
  const badge = 'NOW IN OPEN BETA  •  finfrenzy.io';
  const bw = ctx.measureText(badge).width + 56, bh = 52;
  const bx = (W - bw) / 2, by = H - 60;
  roundRect(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(56,189,248,0.96)';
  ctx.fill();
  ctx.fillStyle = '#042330';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, W / 2, by + bh / 2 + 1);

  const buf = canvas.toBuffer('image/jpeg', 92);
  fs.writeFileSync(OUT, buf);
  console.log('Wrote', OUT, buf.length, 'bytes', `(${W}x${H})`);
})().catch((e) => { console.error(e); process.exit(1); });
