import { useEffect, useRef } from 'react';
import { cssVar, type Effects } from '../../lib/settings';

interface Props {
  heatmap: number[][];
  level: Effects;
  /** Changes when theme or accent changes, so colours are re-read. */
  themeKey: string;
}

const COLS = 24;
const ROWS = 7;

/**
 * Isometric wall of commit pillars. Each pillar is one hour of one weekday from the real
 * heatmap, and a travelling wave rolls through the wall. Pauses when off screen or in a hidden tab.
 */
export function CommitWave({ heatmap, level, themeKey }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const palette = { hot: cssVar('--accent-ink'), warm: cssVar('--accent'), empty: cssVar('--raised'), edge: cssVar('--line-strong') };
    const shade = themeKey.startsWith('dark') ? '2,6,18' : '15,23,42';
    const peak = Math.max(1, ...heatmap.flat());
    const frameGap = level === 'full' ? 0 : 33; // balanced = about 30 fps
    const dprCap = level === 'full' ? 2 : 1.5;

    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let last = 0;
    let t = 0;

    const resize = () => {
      const parent = canvas.parentElement!;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const face = (points: number[][], fill: string, overlay: number) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (overlay) {
        ctx.fillStyle = `rgba(${shade},${overlay})`;
        ctx.fill();
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const tile = Math.max(18, Math.min(32, w / 38));
      const tileH = tile * 0.52;
      const cx = w / 2;
      const cy = h * 0.5;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const gx = c - (COLS - 1) / 2;
          const gy = r - (ROWS - 1) / 2;
          const wave = Math.sin(c * 0.36 - t * 1.45 + r * 0.55) * 16 + Math.cos(c * 0.22 + t * 0.9 - r * 0.3) * 7;
          const count = heatmap[r]?.[c] ?? 0;
          const k = count / peak;

          const px = cx + gx * tile * 1.18 - gy * tile * 0.55;
          const py = cy + gy * tileH * 1.75 + gx * tileH * 0.22 - wave;
          const height = 8 + k * 30 + Math.max(0, wave * 0.3);
          const hw = tile * 0.44;
          const hh = tileH * 0.44;
          const fade = Math.max(0.15, 1 - Math.abs(gx) / (COLS * 0.62));

          ctx.save();
          ctx.globalAlpha = fade * (count ? 0.5 + k * 0.5 : 0.55);
          const top = count ? (k > 0.55 ? palette.hot : palette.warm) : palette.empty;
          face([[px - hw, py - height], [px, py - height + hh], [px, py + hh], [px - hw, py]], top, 0.45);
          face([[px, py - height + hh], [px + hw, py - height], [px + hw, py], [px, py + hh]], top, 0.62);
          face([[px, py - height - hh], [px + hw, py - height], [px, py - height + hh], [px - hw, py - height]], top, 0);
          ctx.strokeStyle = palette.edge;
          ctx.lineWidth = 0.6;
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < frameGap) return;
      last = now;
      t += 0.022 * (frameGap ? 1.5 : 1);
      draw();
    };

    resize();
    draw();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas.parentElement!);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(canvas);
    if (level !== 'off') raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [heatmap, level, themeKey]);

  return <canvas ref={canvasRef} className="block w-full h-full" aria-hidden="true" />;
}
