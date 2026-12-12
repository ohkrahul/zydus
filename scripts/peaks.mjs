// One-off: prints each anthem's waveform (72 bars, 0–100) for public/index.html's data-peaks. Rerun if a song changes.
// Needs ffmpeg on PATH. Usage: node scripts/peaks.mjs
import { execFileSync } from 'node:child_process';

const BARS = 72;
for (const n of [1, 2]) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', `public/anthem-${n}.mp3`, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const s = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
  const step = Math.floor(s.length / BARS);
  const rms = Array.from({ length: BARS }, (_, i) => {
    let sum = 0;
    for (let j = i * step; j < (i + 1) * step; j++) sum += s[j] * s[j];
    return Math.sqrt(sum / step);
  });
  const lo = Math.min(...rms), hi = Math.max(...rms); // stretch min..max: mastered music is loud throughout
  console.log(`anthem-${n}:`, rms.map((v) => Math.round(12 + 88 * (v - lo) / (hi - lo))).join(','));
}
