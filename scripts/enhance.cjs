// Enhance a source image: 2x upscale + unsharp-mask sharpen + color/contrast boost.
// Usage: node scripts/enhance.cjs "<inPath>" "<outPath>" [scale]
const fs = require('fs');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const [, , inPath, outPath, scaleArg] = process.argv;
if (!inPath || !outPath) {
  console.error('Usage: node scripts/enhance.cjs <in> <out> [scale]');
  process.exit(1);
}
const SCALE = Number(scaleArg) || 2;

function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

(async () => {
  const img = await loadImage(inPath);
  const W = Math.round(img.width * SCALE);
  const H = Math.round(img.height * SCALE);

  // --- Upscale with high-quality smoothing ---
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, W, H);

  // --- Grab pixels ---
  const base = ctx.getImageData(0, 0, W, H);
  const src = base.data;

  // --- Build a blurred copy for unsharp masking ---
  const blurCanvas = createCanvas(W, H);
  const bctx = blurCanvas.getContext('2d');
  bctx.filter = 'blur(2px)';
  bctx.drawImage(c, 0, 0);
  bctx.filter = 'none';
  const blur = bctx.getImageData(0, 0, W, H).data;

  const AMOUNT = 0.9;       // unsharp strength
  const SAT = 1.18;         // saturation multiplier
  const CONTRAST = 1.08;    // contrast multiplier
  const BRIGHT = 2;         // slight brightness lift

  const out = ctx.createImageData(W, H);
  const o = out.data;

  for (let i = 0; i < src.length; i += 4) {
    // Unsharp mask: src + amount*(src - blur)
    let r = src[i]     + AMOUNT * (src[i]     - blur[i]);
    let g = src[i + 1] + AMOUNT * (src[i + 1] - blur[i + 1]);
    let b = src[i + 2] + AMOUNT * (src[i + 2] - blur[i + 2]);

    // Saturation around luma
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = luma + (r - luma) * SAT;
    g = luma + (g - luma) * SAT;
    b = luma + (b - luma) * SAT;

    // Contrast around mid + brightness
    r = (r - 128) * CONTRAST + 128 + BRIGHT;
    g = (g - 128) * CONTRAST + 128 + BRIGHT;
    b = (b - 128) * CONTRAST + 128 + BRIGHT;

    o[i]     = clamp(r);
    o[i + 1] = clamp(g);
    o[i + 2] = clamp(b);
    o[i + 3] = src[i + 3];
  }
  ctx.putImageData(out, 0, 0);

  const isPng = /\.png$/i.test(outPath);
  const buf = isPng ? c.toBuffer('image/png') : c.toBuffer('image/jpeg', 94);
  fs.writeFileSync(outPath, buf);
  console.log('Wrote', outPath, buf.length, 'bytes', `(${W}x${H})`);
})().catch((e) => { console.error(e); process.exit(1); });
