// Generates assets/og-banner.jpg — a 1200x630 social thumbnail:
// the hero shark art with a bold "FINFRENZY" wordmark ARCHED over the shark,
// plus a tagline + "Now in Open Beta" badge.
// Run: node scripts/make-og.cjs
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const W = 1200, H = 630;
const ASSETS = path.join(__dirname, '..', 'assets');
const OUT = path.join(ASSETS, 'og-banner.jpg');

(async () => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // --- Background: shark art, scaled to COVER the frame ---
  const shark = await loadImage(path.join(ASSETS, 'hero.jpg'));
  const scale = Math.max(W / shark.width, H / shark.height);
  const dw = shark.width * scale, dh = shark.height * scale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2 - 10;
  ctx.drawImage(shark, dx, dy, dw, dh);

  // --- Scrims for legibility ---
  // Top scrim so the arched title pops against the bright water.
  const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.5);
  topGrad.addColorStop(0, 'rgba(4,35,48,0.72)');
  topGrad.addColorStop(1, 'rgba(4,35,48,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, H);
  // Bottom scrim for the tagline.
  const botGrad = ctx.createLinearGradient(0, H * 0.6, 0, H);
  botGrad.addColorStop(0, 'rgba(4,35,48,0)');
  botGrad.addColorStop(1, 'rgba(4,35,48,0.85)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 0, W, H);

  // --- "FINFRENZY" wordmark, ARCHED over the shark ---
  // Draw each letter rotated along a circular arc so the word curves like a
  // logo. The arc bows upward (smile shape) across the top-center.
  const title = 'FINFRENZY';
  const cx = W / 2;            // arc center X
  const cyArc = 760;          // arc center Y (below the frame -> upward bow)
  const radius = 560;         // arc radius
  const titleFontPx = 120;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${titleFontPx}px Arial, sans-serif`;

  // Per-letter advance widths to space them evenly along the arc.
  const widths = [...title].map((ch) => ctx.measureText(ch).width);
  // Tracking (extra px between letters)
  const tracking = 10;
  const totalArcLen = widths.reduce((a, w) => a + w, 0) + tracking * (title.length - 1);
  const totalAngle = totalArcLen / radius;           // radians spanned
  let angle = -totalAngle / 2;                        // start at left of arc

  const titleGrad = ctx.createLinearGradient(0, cyArc - radius - 70, 0, cyArc - radius + 70);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(1, '#38bdf8');

  for (let i = 0; i < title.length; i++) {
    const w = widths[i];
    const half = (w / 2) / radius;
    angle += half;                                   // advance to letter center

    ctx.save();
    ctx.translate(cx, cyArc);
    ctx.rotate(angle);
    ctx.translate(0, -radius);                        // move up to the arc

    // shadow + stroke + gradient fill
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 11;
    ctx.strokeStyle = 'rgba(4,35,48,0.9)';
    ctx.strokeText(title[i], 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = titleGrad;
    ctx.fillText(title[i], 0, 0);
    ctx.restore();

    angle += half + tracking / radius;                // advance past letter + tracking
  }

  // --- Tagline (bottom-center) ---
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillText('Eat. Grow. Dominate the Reef.', W / 2, H - 92);
  ctx.restore();

  // --- "NOW IN OPEN BETA" pill badge (bottom-center, under tagline) ---
  ctx.font = 'bold 30px Arial, sans-serif';
  const badgeText = 'NOW IN OPEN BETA  •  finfrenzy.io';
  const bt = ctx.measureText(badgeText);
  const padX = 28, bh = 54;
  const bw = bt.width + padX * 2;
  const bx = (W - bw) / 2, by = H - 64;
  roundRect(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(56,189,248,0.95)';
  ctx.fill();
  ctx.fillStyle = '#042330';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, W / 2, by + bh / 2 + 1);

  // --- Export JPG ---
  const buf = canvas.toBuffer('image/jpeg', 92);
  fs.writeFileSync(OUT, buf);
  console.log('Wrote', OUT, buf.length, 'bytes', `(${W}x${H})`);
})().catch((e) => { console.error(e); process.exit(1); });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
