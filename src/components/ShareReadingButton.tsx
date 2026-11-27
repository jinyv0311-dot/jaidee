'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, Share2, Smartphone, Sparkles, X } from 'lucide-react';
import { cardName } from '@/lib/cardName';
import { getMessages } from '@/lib/i18n';
import { getTodayLuckyColor } from '@/lib/luckyColor';
import { getSpread, positionLabel } from '@/lib/spreads';
import type { DrawnCard, Locale, SpreadKey } from '@/types';

type PosterMode = 'card' | 'wallpaper';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function segmentWords(text: string, locale: Locale): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(locale === 'th' ? 'th' : 'zh', { granularity: 'word' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  locale: Locale,
  maxLines: number
): string[] {
  const clean = text.replace(/^\s*[（(][^）)\n]{1,24}[）)]\s*/, '');
  const paragraphs = clean
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const tokens = segmentWords(para, locale);
    let current = '';
    for (const token of tokens) {
      const next = current + token;
      if (ctx.measureText(next).width > maxWidth && current) {
        lines.push(current);
        current = token.trimStart();
        if (lines.length >= maxLines) {
          lines[maxLines - 1] = lines[maxLines - 1].replace(/[，。、,. ]*$/, '') + '…';
          return lines;
        }
      } else {
        current = next;
      }
    }
    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h * 1.025;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * 1.025;
    drawH = drawW / imgRatio;
  }
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.slice(0, 2), 16) || 224;
  const g = parseInt(cleaned.slice(2, 4), 16) || 168;
  const b = parseInt(cleaned.slice(4, 6), 16) || 106;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

async function renderPosterDataUrl({
  drawn,
  spreadKey,
  excerpt,
  locale,
  mode,
}: {
  drawn: DrawnCard[];
  spreadKey: SpreadKey;
  excerpt: string;
  locale: Locale;
  mode: PosterMode;
}): Promise<string> {
  const t = getMessages(locale);
  const lucky = getTodayLuckyColor(locale);
  const single = drawn.length === 1;

  const fontSans =
    locale === 'th'
      ? '"Noto Sans Thai", system-ui, sans-serif'
      : '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const fontSerif =
    locale === 'th'
      ? '"Noto Serif Thai", "Thonburi", Georgia, serif'
      : '"Songti SC", "STSong", Georgia, serif';

  const images = await Promise.all(
    drawn.map((d) =>
      d.card.name_short ? loadImg(`/cards/${d.card.name_short}`) : Promise.resolve(null)
    )
  );

  // ============== 模式 B：9:19.5 泰式开运锁屏壁纸 (1080 × 2340) ==============
  if (mode === 'wallpaper') {
    const W = 1080;
    const H = 2340;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // 1. 深邃夜空基底 + 今日泰式幸运色圣坛辉光（顶部 26% 刻意留暗留白，适配手机锁屏时钟）
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#090812');
    bg.addColorStop(0.45, '#120f1e');
    bg.addColorStop(1, '#08070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const auraCenterY = H * 0.49;
    const luckyGlow = ctx.createRadialGradient(W / 2, auraCenterY, 40, W / 2, auraCenterY, 590);
    luckyGlow.addColorStop(0, hexToRgba(lucky.hex, 0.34));
    luckyGlow.addColorStop(0.48, hexToRgba(lucky.secondaryHex, 0.14));
    luckyGlow.addColorStop(1, 'rgba(9, 8, 18, 0)');
    ctx.fillStyle = luckyGlow;
    ctx.fillRect(0, 0, W, H);

    // 繁星点缀
    let seed = 20261127;
    const rand = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 95; i++) {
      const sx = rand() * W;
      const sy = rand() * H;
      const sr = 0.8 + rand() * 1.6;
      ctx.fillStyle = `rgba(244, 232, 208, ${(0.12 + rand() * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 中央精密星盘神圣几何环
    ctx.save();
    ctx.translate(W / 2, auraCenterY);
    ctx.strokeStyle = 'rgba(236, 206, 158, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 390, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 12]);
    ctx.strokeStyle = 'rgba(236, 206, 158, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 428, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = hexToRgba(lucky.hex, 0.38);
    ctx.beginPath();
    ctx.arc(0, 0, 466, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. 牌面置于锁屏黄金视觉中心（Y ≈ 740 ~ 1420，完美避开上方锁屏时间与下方手电筒按钮）
    const cardW = single ? 360 : 254;
    const cardH = single ? 620 : 438;
    const gap = 36;
    const totalW = drawn.length * cardW + (drawn.length - 1) * gap;
    const startX = (W - totalW) / 2;
    const cardY = auraCenterY - cardH / 2 - 20;

    drawn.forEach((d, i) => {
      const x = startX + i * (cardW + gap);
      const localName = cardName(d.card, locale);
      const orientText = d.reversed ? t.reversed : t.upright;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#241f2d';
      roundedRect(ctx, x, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.restore();

      const img = images[i];
      if (img) {
        const pad = 9;
        const innerW = cardW - pad * 2;
        const innerH = cardH - pad * 2;
        ctx.save();
        roundedRect(ctx, x + pad, cardY + pad, innerW, innerH, 14);
        ctx.clip();
        ctx.translate(x + cardW / 2, cardY + cardH / 2);
        if (d.reversed) ctx.rotate(Math.PI);
        drawCoverImage(ctx, img, innerW, innerH);
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(238, 212, 166, 0.8)';
      ctx.lineWidth = 2.5;
      roundedRect(ctx, x, cardY, cardW, cardH, 20);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2d9ad';
      ctx.font = `500 ${single ? 30 : 24}px ${fontSerif}`;
      ctx.fillText(
        single ? `✦ ${localName} ✦` : `${localName} · ${orientText}`,
        x + cardW / 2,
        cardY + cardH + 54
      );
    });

    // 3. 下半区精炼疗愈短句（最多 3 行，保持锁屏高级极简呼吸感）
    const quoteTopY = cardY + cardH + 150;
    ctx.strokeStyle = 'rgba(224, 168, 106, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(260, quoteTopY - 34);
    ctx.lineTo(W - 260, quoteTopY - 34);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3eef8';
    ctx.font = `400 32px ${fontSans}`;
    const shortLines = wrapLines(ctx, excerpt, W - 220, locale, 3);
    shortLines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, quoteTopY + 26 + idx * 54);
    });

    // 4. 泰式今日幸运色点缀 + 底部极简署名（留出底部安全区）
    const badgeY = H - 256;
    const badgeLabel =
      locale === 'zh'
        ? `今日幸运色 · ${lucky.colorName} · ${lucky.blessing}`
        : `สีมงคล${lucky.dayName} · ${lucky.colorName}`;
    ctx.font = `400 24px ${fontSans}`;
    const pillW = Math.min(W - 140, ctx.measureText(badgeLabel).width + 92);
    ctx.fillStyle = 'rgba(22, 19, 34, 0.72)';
    ctx.strokeStyle = hexToRgba(lucky.hex, 0.55);
    ctx.lineWidth = 1.5;
    roundedRect(ctx, (W - pillW) / 2, badgeY - 28, pillW, 56, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lucky.hex;
    ctx.beginPath();
    ctx.arc((W - pillW) / 2 + 32, badgeY, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e7dfef';
    ctx.fillText(badgeLabel, W / 2 + 12, badgeY + 8);

    ctx.fillStyle = 'rgba(235, 210, 164, 0.62)';
    ctx.font = '500 22px Georgia, serif';
    ctx.fillText('✦   J A I D E E   ✦', W / 2, H - 150);

    return canvas.toDataURL('image/png');
  }

  // ============== 模式 A：经典签文卡片海报 (900 × 自适应高) ==============
  const W = 900;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return '';
  mctx.font = `400 26px ${fontSans}`;
  const textBoxW = W - 208;
  const wrapped = wrapLines(mctx, excerpt, textBoxW, locale, 9);
  const lineH = 46;

  const cardW = single ? 246 : 204;
  const cardH = single ? 424 : 352;
  const cardY = single ? 202 : 226;
  const dividerY = cardY + cardH + 82;
  const textBlockH = Math.max(2, wrapped.length) * lineH;
  const H = Math.max(1120, dividerY + 66 + textBlockH + 132);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1c1629');
  bg.addColorStop(0.5, '#120f1d');
  bg.addColorStop(1, '#0b0913');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowTop = ctx.createRadialGradient(
    W * 0.5,
    cardY + cardH * 0.45,
    24,
    W * 0.5,
    cardY + cardH * 0.45,
    480
  );
  glowTop.addColorStop(0, 'rgba(224, 168, 106, 0.22)');
  glowTop.addColorStop(0.52, hexToRgba(lucky.hex, 0.11));
  glowTop.addColorStop(1, 'rgba(17, 14, 27, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, W, H);

  let seed = 20261125;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 60; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.6 + rand() * 1.35;
    ctx.fillStyle = `rgba(238, 224, 196, ${(0.12 + rand() * 0.34).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(224, 168, 106, 0.5)';
  ctx.lineWidth = 2;
  roundedRect(ctx, 34, 34, W - 68, H - 68, 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 168, 106, 0.18)';
  ctx.lineWidth = 1;
  roundedRect(ctx, 48, 48, W - 96, H - 96, 16);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#efd5a7';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText('✦   J A I D E E   ✦', W / 2, 106);

  const spreadTitle =
    spreadKey === 'free'
      ? locale === 'zh'
        ? '自由三牌 · 整体映照'
        : 'ไพ่สามใบ · ภาพรวมใจ'
      : getSpread(spreadKey).name[locale];
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  ctx.fillStyle = '#beb3ce';
  ctx.font = `400 19px ${fontSans}`;
  ctx.fillText(`${spreadTitle}  ·  ${dateStr}`, W / 2, 144);

  const gap = 34;
  const totalW = drawn.length * cardW + (drawn.length - 1) * gap;
  const startX = (W - totalW) / 2;

  drawn.forEach((d, i) => {
    const x = startX + i * (cardW + gap);
    const pos = single ? '' : positionLabel(spreadKey, i, locale);
    const localName = cardName(d.card, locale);
    const orientText = d.reversed ? t.reversed : t.upright;

    if (pos) {
      ctx.fillStyle = '#cec2de';
      ctx.font = `500 20px ${fontSerif}`;
      ctx.fillText(pos, x + cardW / 2, cardY - 18);
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#26202f';
    roundedRect(ctx, x, cardY, cardW, cardH, 14);
    ctx.fill();
    ctx.restore();

    const img = images[i];
    if (img) {
      const pad = 7;
      const innerW = cardW - pad * 2;
      const innerH = cardH - pad * 2;
      ctx.save();
      roundedRect(ctx, x + pad, cardY + pad, innerW, innerH, 10);
      ctx.clip();
      ctx.translate(x + cardW / 2, cardY + cardH / 2);
      if (d.reversed) ctx.rotate(Math.PI);
      drawCoverImage(ctx, img, innerW, innerH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ebd2a4';
      ctx.font = `600 24px ${fontSerif}`;
      ctx.fillText(localName, x + cardW / 2, cardY + cardH / 2);
    }

    ctx.strokeStyle = 'rgba(235, 210, 164, 0.74)';
    ctx.lineWidth = 2;
    roundedRect(ctx, x, cardY, cardW, cardH, 14);
    ctx.stroke();

    ctx.fillStyle = '#f0d8ae';
    ctx.font = `500 22px ${fontSerif}`;
    ctx.fillText(
      single ? `✦ ${localName} ✦` : `${localName} · ${orientText}`,
      x + cardW / 2,
      cardY + cardH + 40
    );
  });

  ctx.strokeStyle = 'rgba(224, 168, 106, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(150, dividerY);
  ctx.lineTo(W / 2 - 24, dividerY);
  ctx.moveTo(W / 2 + 24, dividerY);
  ctx.lineTo(W - 150, dividerY);
  ctx.stroke();
  ctx.fillStyle = '#e0a86a';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('✦', W / 2, dividerY + 6);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4eff9';
  ctx.font = `400 26px ${fontSans}`;
  const textBoxX = 104;
  const startTextY = dividerY + 60;
  wrapped.forEach((line, idx) => {
    ctx.fillText(line, textBoxX, startTextY + idx * lineH);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(199, 189, 214, 0.68)';
  ctx.font = `400 18px ${fontSans}`;
  ctx.fillText(
    locale === 'zh'
      ? `Jaidee · 今日幸运色：${lucky.colorName}`
      : `Jaidee · สีมงคล${lucky.dayName}: ${lucky.colorName}`,
    W / 2,
    H - 68
  );

  return canvas.toDataURL('image/png');
}

export function ShareReadingActions({
  drawn,
  spreadKey,
  responseText,
  locale,
  compact = false,
}: {
  drawn: DrawnCard[];
  spreadKey: SpreadKey | null;
  responseText: string;
  locale: Locale;
  compact?: boolean;
}) {
  const t = getMessages(locale);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PosterMode>('card');
  const [posterState, setPosterState] = useState<{ key: string; url: string } | null>(null);

  const posterKey = `${mode}|${spreadKey ?? ''}|${locale}|${drawn.map((d) => `${d.card.id}${d.reversed ? 'R' : ''}`).join('-')}|${responseText.length}`;
  const posterUrl = posterState?.key === posterKey ? posterState.url : '';
  const rendering = open && !posterUrl;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !spreadKey || !drawn.length || posterUrl) return;
    let cancelled = false;

    const paragraphs = responseText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const excerpt =
      spreadKey === 'daily' || paragraphs.length <= 1
        ? paragraphs.join('\n')
        : paragraphs[paragraphs.length - 1];

    void renderPosterDataUrl({ drawn, spreadKey, excerpt, locale, mode }).then((url) => {
      if (!cancelled) {
        setPosterState({ key: posterKey, url });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, drawn, spreadKey, responseText, locale, mode, posterKey, posterUrl]);

  if (!spreadKey || !responseText.trim()) return null;

  const isDaily = spreadKey === 'daily';

  const copyText = async () => {
    const cardsLine = drawn
      .map((d) => {
        const name = cardName(d.card, locale);
        const orient = isDaily ? '' : ` (${d.reversed ? t.reversed : t.upright})`;
        return `${d.positionLabel && !isDaily ? `${d.positionLabel}: ` : ''}${name}${orient}`;
      })
      .join(' · ');

    const payload = `✦ Jaidee · ${getSpread(spreadKey).name[locale]}\n${cardsLine}\n\n${responseText.trim()}`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard errors */
    }
  };

  const downloadOrShare = async () => {
    if (!posterUrl) return;
    const filename = `jaidee-${mode === 'wallpaper' ? 'wallpaper' : 'reading'}-${Date.now()}.png`;
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (
        typeof navigator !== 'undefined' &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: 'Jaidee',
        });
        return;
      }
    } catch {
      /* 回退到直接下载 */
    }

    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = filename;
    a.click();
  };

  const modalSubtitle =
    mode === 'wallpaper'
      ? locale === 'zh'
        ? '9:19.5 手机锁屏比例 · 融入今日幸运色并预留顶部时钟区'
        : 'สัดส่วนหน้าจอมือถือ 9:19.5 · ผสานสีมงคลวันนี้และเว้นพื้นที่นาฬิกา'
      : isDaily
        ? locale === 'zh'
          ? '今日灵感签 · 可保存图片或直接分享'
          : 'การ์ดพลังงานวันนี้ · บันทึกหรือแชร์ได้เลย'
        : locale === 'zh'
          ? '已自动隐去私密提问，仅保留牌面与核心指引'
          : 'ซ่อนคำถามส่วนตัวแล้ว เหลือเพียงไพ่และข้อคิดสำคัญ';

  const modalNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.shareCard}
            className="fixed inset-0 flex items-center justify-center p-4 sm:p-6"
            style={{
              zIndex: 9999,
              background: 'rgba(8, 6, 15, 0.80)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
            onClick={() => setOpen(false)}
          >
            <div
              className="fade-in-up flex max-h-[92dvh] w-full max-w-[440px] flex-col gap-3 rounded-2xl p-4 sm:p-5"
              style={{
                background: 'color-mix(in srgb, var(--color-surface) 96%, #14111f)',
                border: '1px solid rgba(224, 168, 106, 0.36)',
                boxShadow: '0 28px 80px rgba(0, 0, 0, 0.65), inset 0 1px rgba(255, 245, 225, 0.08)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 text-left">
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                    {t.shareCard}
                  </h3>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                    {modalSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t.cancel}
                  className="shrink-0 rounded-full p-1.5 transition-colors hover:opacity-85"
                  style={{
                    background: 'var(--color-surface-raised)',
                    color: 'var(--color-text-muted)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>

              {/* 签文卡 / 9:19.5 开运锁屏壁纸 切换 */}
              <div
                className="grid grid-cols-2 gap-1 rounded-full p-1"
                style={{
                  background: 'var(--color-surface-raised)',
                  border: '1px solid var(--color-border)',
                }}
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'card'}
                  onClick={() => setMode('card')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-all"
                  style={{
                    background: mode === 'card' ? 'var(--color-accent-soft)' : 'transparent',
                    color: mode === 'card' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  <span>{locale === 'zh' ? '签文海报' : 'การ์ดข้อความ'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'wallpaper'}
                  onClick={() => setMode('wallpaper')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-all"
                  style={{
                    background: mode === 'wallpaper' ? 'var(--color-accent-soft)' : 'transparent',
                    color: mode === 'wallpaper' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  }}
                >
                  <Smartphone size={13} aria-hidden="true" />
                  <span>{locale === 'zh' ? '开运锁屏 9:19.5' : 'วอลเปเปอร์สายมู'}</span>
                </button>
              </div>

              <div
                className="flex min-h-[280px] flex-1 items-center justify-center overflow-hidden rounded-xl p-2.5"
                style={{
                  background: 'radial-gradient(circle at 50% 35%, #231c34, #0e0b16)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                {rendering || !posterUrl ? (
                  <span className="text-sm" style={{ color: '#c8bdd8' }}>
                    {t.thinking}
                  </span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={posterUrl}
                    alt={t.shareCard}
                    className="max-h-[58dvh] w-auto rounded-lg object-contain shadow-2xl"
                  />
                )}
              </div>

              <div className="flex w-full items-center justify-end gap-2.5 pt-0.5">
                <button
                  type="button"
                  className="btn btn-ghost text-sm"
                  style={{ padding: '8px 16px', minHeight: 38, borderRadius: 999 }}
                  onClick={() => setOpen(false)}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary text-sm"
                  style={{
                    padding: '8px 20px',
                    minHeight: 38,
                    borderRadius: 999,
                    color: '#231b1f',
                    background: 'linear-gradient(112deg, #efd7ad, #d8b27c 88%)',
                  }}
                  disabled={!posterUrl || rendering}
                  onClick={() => void downloadOrShare()}
                >
                  <Download size={15} aria-hidden="true" />
                  <span>
                    {mode === 'wallpaper'
                      ? locale === 'zh'
                        ? '保存锁屏壁纸'
                        : 'บันทึกวอลเปเปอร์'
                      : t.savePoster}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {compact ? (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            className="conversation-tone-chip"
            onClick={() => void copyText()}
            title={t.copyReading}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            <span className="hidden sm:inline">{copied ? t.copied : t.copyReading}</span>
          </button>
          <button
            type="button"
            className="conversation-tone-chip"
            onClick={() => setOpen(true)}
            title={t.shareCard}
          >
            <Share2 size={13} aria-hidden="true" />
            <span className="hidden sm:inline">{t.shareCard}</span>
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="btn btn-ghost" onClick={() => void copyText()}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied ? t.copied : t.copyReading}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            <Sparkles size={16} aria-hidden="true" />
            <span>{t.shareCard}</span>
          </button>
        </>
      )}
      {modalNode}
    </>
  );
}
