// Generates assets/og-banner.jpg (1200x630) from the enhanced "Fin Frenzy"
// square art by cropping a wide band that keeps the title + shark, then adds a
// small "NOW ON GOOGLE PLAY • finfrenzy.io" badge at the bottom.
// Run: node scripts/make-og.cjs
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const W = 1200, H = 630;
const ASSETS = path.join(__dirname, '..', 'assets');
const SRC = path.join(ASSETS, 'finfrenzy-art.png'); // enhanced square art (copied into assets)
const OUT = path.join(ASSETS, 'og-banner.jpg');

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
  const art = await loadImage(SRC);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Crop a wide band from the square art. We want the full image WIDTH (so the
  // title "Fin Frenzy" isn't cut on the sides) and a vertical slice tall enough
  // to span title->shark. Scale art to the banner width, then anchor near the top.
  const scale = W / art.width;
  const drawW = W;
  const drawH = art.height * scale;      // taller than H -> we crop the bottom
  const dx = 0;
  // Anchor so the title (top) stays; show from the very top down through the shark.
  const dy = -(drawH - H) * 0.12;        // keep most of the top; trim a bit of top + more bottom
  ctx.drawImage(art, dx, dy, drawW, drawH);

  // --- bottom scrim for badge legibility ---
  const scrim = ctx.createLinearGradient(0, H - 120, 0, H);
  scrim.addColorStop(0, 'rgba(4,35,48,0)');
  scrim.addColorStop(1, 'rgba(4,35,48,0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // --- NOW ON GOOGLE PLAY badge (bottom-center) ---
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badge = 'NOW ON GOOGLE PLAY  •  finfrenzy.io';
  const bw = ctx.measureText(badge).width + 56, bh = 54;
  const bx = (W - bw) / 2, by = H - 68;
  roundRect(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(56,189,248,0.96)';
  ctx.fill();
  ctx.fillStyle = '#042330';
  ctx.fillText(badge, W / 2, by + bh / 2 + 1);

  const buf = canvas.toBuffer('image/jpeg', 92);
  fs.writeFileSync(OUT, buf);
  console.log('Wrote', OUT, buf.length, 'bytes', `(${W}x${H})`);
})().catch((e) => { console.error(e); process.exit(1); });
