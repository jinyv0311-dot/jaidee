'use client';

import { useEffect, useRef } from 'react';
import '@/app/ascent-trail.css';

// 电影级星辰大法阵升空特效（60fps Canvas）：
//   1. 启阵瞬间金色能量冲击环
//   2. 对应每张卡牌的圣光光柱（柔边羽化 + 呼吸光晕）
//   3. 双股反相流光丝带（星金 + 月白轻盈交织升腾）
//   4. 72 枚立体旋升金粉余烬与闪烁十字星芒
function drawDiamondStar(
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
  ctx.lineTo(x + size * 0.22, y - size * 0.22);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size * 0.22, y + size * 0.22);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.22, y + size * 0.22);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - size * 0.22, y - size * 0.22);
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
  const W = 480;
  const H = 260;
  const cx = W / 2;
  const baseY = H - 24;

  const goldRgb = isLight ? '182, 126, 52' : '246, 206, 138';
  const brightRgb = isLight ? '224, 174, 96' : '255, 244, 214';
  const violetRgb = isLight ? '146, 118, 178' : '188, 162, 238';
  const sparkMain = isLight ? '#996424' : '#fff6de';
  const sparkSub = isLight ? '#c88f46' : '#f2c882';

  // 开启加色辉光（暗色模式下产生极其华丽的体积光质感）
  ctx.save();
  if (!isLight) {
    ctx.globalCompositeOperation = 'lighter';
  }

  const riseProgress = Math.min(1, time / 0.85);
  const riseEase = 1 - Math.pow(1 - riseProgress, 3);
  const pulse = 0.88 + 0.12 * Math.sin(time * 4.2);

  // 1. 中心法阵升腾大光柱（柔边体积光）
  const pillarW = 136 + Math.sin(time * 2.5) * 10;
  const pillarGrad = ctx.createLinearGradient(cx, baseY, cx, 6);
  pillarGrad.addColorStop(0, `rgba(${goldRgb}, ${(isLight ? 0.24 : 0.34) * riseEase * pulse})`);
  pillarGrad.addColorStop(0.32, `rgba(${brightRgb}, ${(isLight ? 0.14 : 0.22) * riseEase * pulse})`);
  pillarGrad.addColorStop(0.72, `rgba(${violetRgb}, ${(isLight ? 0.08 : 0.12) * riseEase})`);
  pillarGrad.addColorStop(1, `rgba(${goldRgb}, 0)`);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - pillarW * 0.72, baseY);
  ctx.quadraticCurveTo(cx - pillarW * 0.45, H * 0.48, cx - pillarW * 0.92, 0);
  ctx.lineTo(cx + pillarW * 0.92, 0);
  ctx.quadraticCurveTo(cx + pillarW * 0.45, H * 0.48, cx + pillarW * 0.72, baseY);
  ctx.closePath();
  ctx.fillStyle = pillarGrad;
  ctx.fill();
  ctx.restore();

  // 2. 对应每张卡牌的独立牵引光束
  const lanes = Math.max(1, count);
  for (let idx = 0; idx < lanes; idx++) {
    const seat = lanes === 1 ? 0 : idx - (lanes - 1) / 2;
    const targetX = cx + seat * 118;
    const beamGrad = ctx.createLinearGradient(cx + seat * 40, baseY, targetX, 12);
    beamGrad.addColorStop(0, `rgba(${goldRgb}, 0)`);
    beamGrad.addColorStop(0.24, `rgba(${brightRgb}, ${(isLight ? 0.22 : 0.32) * riseEase})`);
    beamGrad.addColorStop(0.76, `rgba(${goldRgb}, ${(isLight ? 0.16 : 0.24) * riseEase})`);
    beamGrad.addColorStop(1, `rgba(${goldRgb}, 0)`);

    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + seat * 42, baseY - 4);
    ctx.quadraticCurveTo(cx + seat * 78, H * 0.52, targetX, 14);
    ctx.stroke();

    // 束芯极细亮线
    ctx.lineWidth = 1.35;
    ctx.strokeStyle = `rgba(${brightRgb}, ${(isLight ? 0.45 : 0.65) * riseEase * pulse})`;
    ctx.beginPath();
    ctx.moveTo(cx + seat * 42, baseY - 4);
    ctx.quadraticCurveTo(cx + seat * 78, H * 0.52, targetX, 14);
    ctx.stroke();
  }

  // 3. 双股反相星轨光带（轻盈、渐细、立体交织，营造魔力升腾包裹感）
  const strands = [
    { phaseOffset: 0, rgb: brightRgb, width: 2.0, alpha: isLight ? 0.52 : 0.72 },
    { phaseOffset: Math.PI, rgb: violetRgb, width: 1.5, alpha: isLight ? 0.38 : 0.56 },
  ];

  for (const strand of strands) {
    const steps = 64;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * riseEase;
      const angle = t * Math.PI * 3.1 - time * 2.8 + strand.phaseOffset;
      const radius = (128 * (1 - t * 0.42) + 26) * (0.85 + 0.15 * Math.sin(t * Math.PI));
      const x = cx + Math.cos(angle) * radius;
      const y = baseY - t * (baseY - 12) + Math.sin(angle) * 16 * (1 - t * 0.5);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const ribbonGrad = ctx.createLinearGradient(0, baseY, 0, 10);
    ribbonGrad.addColorStop(0, `rgba(${strand.rgb}, 0)`);
    ribbonGrad.addColorStop(0.18, `rgba(${strand.rgb}, ${strand.alpha})`);
    ribbonGrad.addColorStop(0.75, `rgba(${strand.rgb}, ${strand.alpha * 0.75})`);
    ribbonGrad.addColorStop(1, `rgba(${strand.rgb}, 0)`);

    // 外柔光晕
    ctx.strokeStyle = ribbonGrad;
    ctx.lineWidth = strand.width * 3.4;
    ctx.globalAlpha = 0.25;
    ctx.stroke();

    // 锐利丝芯
    ctx.lineWidth = strand.width;
    ctx.globalAlpha = 1;
    ctx.stroke();
  }

  // 4. 启阵爆发光环（前 0.9 秒从法阵中心向上升起的水平光环）
  if (time < 1.15) {
    const ringT = time / 1.15;
    const ringY = baseY - Math.pow(ringT, 0.78) * (baseY - 26);
    const ringRx = 62 + ringT * 138;
    const ringRy = 12 + ringT * 18;
    const ringAlpha = Math.sin(Math.PI * ringT) * (isLight ? 0.55 : 0.78);
    ctx.strokeStyle = `rgba(${brightRgb}, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = 2.2 * (1 - ringT * 0.55);
    ctx.beginPath();
    ctx.ellipse(cx, ringY, ringRx, ringRy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // 5. 64 枚螺旋升腾的星尘余烬与闪烁四角星芒
  for (let i = 0; i < 64; i++) {
    const speed = 0.34 + (i % 5) * 0.08;
    const p = (i * 0.1731 + time * speed) % 1;
    const angle = i * 1.9 + p * 4.6 - time * 1.45;
    const r = (24 + ((i * 37) % 132)) * (0.72 + p * 0.46);
    const x = cx + Math.cos(angle) * r;
    const y = baseY - p * (baseY - 8);
    const twinkle = 0.55 + 0.45 * Math.sin(time * 7 + i * 2.3);
    const alpha = Math.sin(Math.PI * p) * twinkle * (isLight ? 0.78 : 0.94);

    if (i % 4 === 0) {
      drawDiamondStar(ctx, x, y, 4.2 + (i % 3) * 1.4, sparkMain, alpha);
    } else {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 3 === 0 ? sparkMain : sparkSub;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 2.1 : 1.15, 0, Math.PI * 2);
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
      ctx.setTransform(el.width / 480, 0, 0, el.height / 260, 0, 0);
      paint(ctx, reduced.matches ? 0.65 : (now - start) / 1000, count, isLight);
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
