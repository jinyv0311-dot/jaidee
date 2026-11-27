'use client';

import { useEffect, useRef } from 'react';
import '@/app/ascent-trail.css';

// 空灵星尘升腾光丝（取代原本像“蚊香”一样的单根粗黄螺旋带）：
// 从星盘底座向每张汇聚中的卡牌牵引出纤细柔和的流光丝线，伴随微小的十字星芒与金粉缓缓冲霄。
function drawStarSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.24, y - size * 0.24);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size * 0.24, y + size * 0.24);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.24, y + size * 0.24);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - size * 0.24, y - size * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paint(
  ctx: CanvasRenderingContext2D,
  time: number,
  count: number,
  isLight: boolean
) {
  const W = 420;
  const H = 190;

  const lineRgb = isLight ? '176, 126, 62' : '242, 208, 152';
  const dotPrimary = isLight ? '#9e6d30' : '#fff2d4';
  const dotSecondary = isLight ? '#c89652' : '#e8c28a';

  // 中心柔和上升光雾柱
  const mist = ctx.createRadialGradient(W / 2, H * 0.58, 8, W / 2, H * 0.55, 145);
  mist.addColorStop(0, `rgba(${lineRgb}, ${isLight ? 0.14 : 0.18})`);
  mist.addColorStop(0.55, `rgba(${lineRgb}, ${isLight ? 0.05 : 0.06})`);
  mist.addColorStop(1, `rgba(${lineRgb}, 0)`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, W, H);

  // 为每张牌绘制对称优雅的纤细上升流光弧线（不打圈、不杂乱）
  const lanes = Math.max(1, count);
  ctx.lineCap = 'round';

  for (let idx = 0; idx < lanes; idx++) {
    const seat = lanes === 1 ? 0 : idx - (lanes - 1) / 2;
    const baseX = W / 2 + seat * 46;
    const topX = W / 2 + seat * 96;
    const sway = Math.sin(time * 2.1 + idx * 1.4) * 8;

    const grad = ctx.createLinearGradient(baseX, H - 18, topX, 8);
    grad.addColorStop(0, `rgba(${lineRgb}, 0)`);
    grad.addColorStop(0.22, `rgba(${lineRgb}, ${isLight ? 0.34 : 0.42})`);
    grad.addColorStop(0.72, `rgba(${lineRgb}, ${isLight ? 0.22 : 0.30})`);
    grad.addColorStop(1, `rgba(${lineRgb}, 0)`);

    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(baseX, H - 16);
    ctx.bezierCurveTo(
      baseX - seat * 14 + sway,
      H * 0.62,
      topX + seat * 8 - sway * 0.6,
      H * 0.32,
      topX,
      6
    );
    ctx.stroke();

    // 副伴随极细丝线
    ctx.lineWidth = 0.65;
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(W / 2 + seat * 22, H - 20);
    ctx.bezierCurveTo(
      W / 2 + seat * 54 - sway * 0.8,
      H * 0.56,
      topX - seat * 12 + sway * 0.5,
      H * 0.28,
      topX,
      10
    );
    ctx.stroke();
  }

  // 缓缓升起的星尘微粒与十字星芒
  for (let i = 0; i < 26; i++) {
    const progress = ((i * 0.293 + time * (0.28 + (i % 4) * 0.05)) % 1);
    const spreadFactor = 0.35 + progress * 0.65;
    const laneOffset = ((i % 7) - 3) * 34 * spreadFactor;
    const driftX = Math.sin(i * 2.1 + progress * 4.5 + time * 1.4) * 9;
    const x = W / 2 + laneOffset + driftX;
    const y = (H - 16) * (1 - progress) + 6 * progress;
    const alpha = Math.sin(Math.PI * progress) * (isLight ? 0.68 : 0.82);

    if (i % 5 === 0) {
      drawStarSpark(ctx, x, y, 3.6 + (i % 3) * 0.9, dotPrimary, alpha);
    } else {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 2 === 0 ? dotPrimary : dotSecondary;
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 1.45 : 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function AscentTrail({ count = 3 }: { count?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;

    let frame = 0;
    const start = performance.now();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const draw = (now: number) => {
      const isLight = document.documentElement.dataset.theme === 'light';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.setTransform(el.width / 420, 0, 0, el.height / 190, 0, 0);
      paint(ctx, reduced.matches ? 0.5 : (now - start) / 1000, count, isLight);
      if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.max(1, Math.round(el.clientWidth * dpr));
      el.height = Math.max(1, Math.round(el.clientHeight * dpr));
      draw(performance.now());
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [count]);

  return <canvas ref={canvas} className="ascent-vortex" aria-hidden="true" />;
}
