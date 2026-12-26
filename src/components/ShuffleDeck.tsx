'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSessionStore } from '@/stores/sessionStore';
import { getMessages } from '@/lib/i18n';
import { playSound } from '@/lib/sound';
import { PickSlots } from './PickSlots';
import '@/app/draw-deck.css';
import '@/app/carousel-rail.css';

// 抽牌仪式（60fps 原生 DOM 走马灯优化版）：
//   第1步 注能：桌面点击启动，触屏长按后展牌。
//   第2步 牌轮走马灯（78 张盖着、已随机打乱）—— rAF 直接驱动可见 ~13 张 DOM 节点样式，仅在跨越整数牌位时更新虚拟窗口，避免每帧全量 React 重渲染。
//   第3步 共鸣流悬停（停转+凸起+金色光晕；部分牌随机“感应”更亮+轻震动，纯氛围不影响结果）
//   选满 needPick → 进入翻牌（SpreadResult 做第4步 3D翻转+背景染色）
const CHARGE_MS = 1200;
const OPENING_MS = 950;
const SLOT_LANDING_MS = 360;
const ASCENT_AND_HOLD_MS = 2200;
const HANDOFF_MS = 380;
const CAROUSEL_SPEED = 1.15; // cards / second

const RAIL_EDGE = 4.65;
const WINDOW_RADIUS = 6; // 虚拟挂载窗口半径（覆盖 RAIL_EDGE 4.65 + 平滑缓冲）

export function ShuffleDeck() {
  const shuffled = useSessionStore((s) => s.shuffled);
  const needPick = useSessionStore((s) => s.needPick);
  const spreadKey = useSessionStore((s) => s.spreadKey);
  const redrawNotice = useSessionStore((s) => s.redrawNotice);
  const confirmPicks = useSessionStore((s) => s.confirmPicks);
  const locale = useSessionStore((s) => s.locale);
  const t = getMessages(locale);

  const count = shuffled.length || 78;
  const initialCenter = Math.floor(count / 2);

  const scrollRef = useRef<number>(initialCenter);
  const velocityRef = useRef<number>(0);
  const inertiaRafRef = useRef<number>(0);
  const [centerIdx, setCenterIdx] = useState<number>(initialCenter);
  const cardNodesRef = useRef<Map<number, HTMLButtonElement>>(new Map());
  const mousePosition = useRef<{ x: number; y: number } | null>(null);
  const gesture = useRef<{
    x: number;
    lastX: number;
    lastTime: number;
    vx: number;
    start: number;
    moved: boolean;
    card?: string;
  } | null>(null);

  const [phase, setPhase] = useState<'charging' | 'opening' | 'fanned' | 'settling' | 'gathering' | 'handoff'>('charging');
  const [holding, setHolding] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sensed, setSensed] = useState<Set<number>>(new Set());

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chargeRafRef = useRef<number>(0);
  const deckRef = useRef<HTMLButtonElement>(null);
  const ringCircleRef = useRef<SVGCircleElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const keyboardCharge = useRef(false);
  const resumeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 最新交互快照供 rAF / 事件处理器无闭包滞后读取（在 useLayoutEffect 中同步，遵循 React 19 refs 规范）
  const liveStateRef = useRef({ picked, hover, paused, dragging, phase });

  const wrap = useCallback((v: number) => ((v % count) + count) % count, [count]);

  const circularOffsetFrom = useCallback(
    (i: number, center: number) => {
      let offset = i - wrap(center);
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;
      return offset;
    },
    [count, wrap]
  );

  // 直接将 3D 弧形轨迹写入可见卡牌 DOM，60fps 下零 React VDOM 开销
  // 升级：悬停卡牌大幅抬起（-24px + 放大 7%），相邻左右牌自动向两侧避让留出呼吸感（真实拨牌手感）
  const applyRailTransforms = useCallback(() => {
    const currentScroll = scrollRef.current;
    const { picked: curPicked, hover: curHover, paused: curPaused, dragging: curDragging, phase: curPhase } =
      liveStateRef.current;
    const isGathering = curPhase === 'gathering' || curPhase === 'handoff';

    cardNodesRef.current.forEach((node, i) => {
      const offset = circularOffsetFrom(i, currentScroll);
      const distance = Math.abs(offset);
      if (distance > RAIL_EDGE) {
        node.style.opacity = '0';
        node.style.pointerEvents = 'none';
        return;
      }
      const isPicked = curPicked.includes(i);
      const isHover = !isGathering && curHover === i;
      const proximity = Math.max(0, 1 - distance / RAIL_EDGE);

      // 邻牌避让：当某张牌被悬停时，其左右 1~2 张邻居顺滑向两边让出空间
      let neighborPart = 0;
      if (!isGathering && !curDragging && curHover !== null && curHover !== i) {
        const deltaFromHover = circularOffsetFrom(i, curHover);
        const absDelta = Math.abs(deltaFromHover);
        if (absDelta > 0.1 && absDelta <= 2.4) {
          neighborPart = Math.sign(deltaFromHover) * (0.26 / (absDelta + 0.35));
        }
      }

      const spread = 2.88 * Math.tanh(offset * 0.39) + neighborPart;
      const baseHeight = 0.59 + 0.41 * Math.exp(-distance * 0.45);
      const baseWidth = 0.76 + 0.24 * Math.exp(-distance);
      const hoverScale = isHover ? 1.075 : isPicked ? 1.03 : 1;
      const width = baseWidth * hoverScale;
      const height = baseHeight * hoverScale;
      const angle = isHover ? 0 : 88 * Math.tanh(offset * 0.37);
      const lift = isHover ? -24 : isPicked ? -10 : 0;
      const opacity = Math.min(1, (RAIL_EDGE - distance) * 2);
      const zIndex = isHover ? 260 : isPicked ? 220 : Math.round(100 + proximity * 100);
      const shade = isPicked || isHover ? 0 : (1 - proximity) * 0.48;
      const dealOrder = Math.abs(Math.round(offset)) * 2 - (offset < 0 ? 1 : 0);

      node.style.opacity = opacity.toFixed(3);
      node.style.pointerEvents = isGathering || opacity < 0.45 ? 'none' : 'auto';
      node.style.transform = `translateX(calc(var(--rail-card-w) * ${spread.toFixed(4)})) translateY(${((1 - baseHeight) * 38 + lift).toFixed(2)}px) perspective(650px) rotateY(${angle.toFixed(2)}deg) scale(${width.toFixed(4)},${height.toFixed(4)})`;
      node.style.zIndex = String(zIndex);
      node.style.setProperty('--card-shade', shade.toFixed(3));
      node.style.setProperty('--deal-order', String(dealOrder));
      node.style.transitionDuration = curDragging || !curPaused ? '0ms' : '240ms';
    });
  }, [circularOffsetFrom]);

  const updateScroll = useCallback(
    (nextScroll: number) => {
      scrollRef.current = nextScroll;
      applyRailTransforms();
      const rounded = Math.round(wrap(nextScroll)) % count;
      setCenterIdx((prev) => (prev === rounded ? prev : rounded));
    },
    [applyRailTransforms, count, wrap]
  );

  // 当前窗口内需要挂载的卡牌索引集合（约 13 张，外加已选中的牌确保不卸载）
  const visibleIndices = useMemo(() => {
    const set = new Set<number>();
    for (let d = -WINDOW_RADIUS; d <= WINDOW_RADIUS; d++) {
      set.add(((centerIdx + d) % count + count) % count);
    }
    picked.forEach((idx) => set.add(idx));
    return Array.from(set).sort((a, b) => a - b);
  }, [centerIdx, count, picked]);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (chargeRafRef.current) {
      cancelAnimationFrame(chargeRafRef.current);
      chargeRafRef.current = 0;
    }
    if (inertiaRafRef.current) {
      cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = 0;
    }
    if (resumeRef.current) {
      clearTimeout(resumeRef.current);
      resumeRef.current = null;
    }
  };
  useEffect(() => clearTimer, []);

  // 每次窗口或状态变化后在浏览器绘制前同步一次样式，防止新进入边缘牌闪烁
  useLayoutEffect(() => {
    liveStateRef.current = { picked, hover, paused, dragging, phase };
    if (phase !== 'charging') applyRailTransforms();
  }, [phase, visibleIndices, picked, hover, paused, dragging, applyRailTransforms]);

  // —— 第1步 蓄力注能（实时驱动曼陀罗金环与光晕强度 --aura）——
  const resetChargeVisual = () => {
    deckRef.current?.style.setProperty('--aura', '0');
    if (ringCircleRef.current) {
      ringCircleRef.current.style.strokeDashoffset = '565.48';
    }
  };

  const startCharge = (keyboard = false) => {
    if (phase !== 'charging' || timerRef.current !== null) return;
    keyboardCharge.current = keyboard;
    setHolding(true);
    playSound('charge');

    let t0 = 0;
    const animateAura = (now: number) => {
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / CHARGE_MS);
      const eased = 1 - Math.pow(1 - p, 2.2);
      deckRef.current?.style.setProperty('--aura', eased.toFixed(3));
      if (ringCircleRef.current) {
        ringCircleRef.current.style.strokeDashoffset = (565.48 * (1 - eased)).toFixed(2);
      }
      if (p < 1) {
        chargeRafRef.current = requestAnimationFrame(animateAura);
      }
    };
    chargeRafRef.current = requestAnimationFrame(animateAura);

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (chargeRafRef.current) {
        cancelAnimationFrame(chargeRafRef.current);
        chargeRafRef.current = 0;
      }
      origin.current = deckRef.current?.getBoundingClientRect() ?? null;
      goFan();
    }, CHARGE_MS);
  };
  const endCharge = () => {
    clearTimer();
    resetChargeVisual();
    setHolding(false);
  };

  const goFan = () => {
    if (phase !== 'charging') return;
    const nextSensed = new Set<number>();
    const n = Math.max(3, Math.round(count * 0.12));
    while (nextSensed.size < n) nextSensed.add(Math.floor(Math.random() * count));
    setSensed(nextSensed);
    setPhase(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'fanned' : 'opening');
    playSound('spread');
  };

  const onChargePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startCharge();
  };

  const onChargePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (e.pointerType !== 'mouse') endCharge();
  };

  const onChargeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) startCharge(true);
  };

  useLayoutEffect(() => {
    if (phase !== 'opening') return;
    const layout = layoutRef.current;
    const rail = layout?.querySelector('.moon-rail')?.getBoundingClientRect();
    const card = layout?.querySelector<HTMLElement>('.fan-card');
    const deck = origin.current;
    if (layout && rail && card && deck) {
      layout.style.setProperty('--deal-start-y', `${deck.y + deck.height / 2 - rail.y - rail.height / 2}px`);
      layout.style.setProperty('--deal-start-scale', String(deck.width / card.offsetWidth));
    }
    const id = setTimeout(() => setPhase('fanned'), OPENING_MS);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'fanned' && keyboardCharge.current) {
      keyboardCharge.current = false;
      layoutRef.current
        ?.querySelector<HTMLElement>(`[data-idx="${Math.floor(count / 2)}"]`)
        ?.focus({ preventScroll: true });
    }
  }, [phase, count]);

  useLayoutEffect(() => {
    if (phase !== 'gathering') return;
    const layout = layoutRef.current;
    const rail = layout?.querySelector<HTMLElement>('.moon-rail');
    const seat = layout?.querySelector<HTMLElement>('.pick-tableau-target');
    const sample = rail?.querySelector<HTMLElement>('.fan-card');
    if (!layout || !rail || !seat || !sample) return;
    const align = () => {
      const r = rail.getBoundingClientRect();
      const s = seat.getBoundingClientRect();
      if (!s.width) return;
      const heroWidth = Math.min(sample.offsetWidth, r.width / (1.25 * needPick));
      layout.style.setProperty('--hero-scale', String(heroWidth / s.width));
      layout.style.setProperty('--hero-step', `${heroWidth * 1.17}px`);
      layout.style.setProperty('--ascent-y', `${s.top + s.height / 2 - (r.top + r.height / 2)}px`);
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(layout);
    observer.observe(rail);
    observer.observe(seat);
    return () => observer.disconnect();
  }, [phase, needPick]);

  useEffect(() => {
    if (phase !== 'settling' && phase !== 'gathering' && phase !== 'handoff') return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (phase === 'settling') {
      const id = setTimeout(() => setPhase('gathering'), reduced ? 0 : SLOT_LANDING_MS);
      return () => clearTimeout(id);
    }
    if (phase === 'gathering') {
      const id = setTimeout(
        () => (reduced ? confirmPicks(picked) : setPhase('handoff')),
        reduced ? 220 : ASCENT_AND_HOLD_MS
      );
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => confirmPicks(picked), HANDOFF_MS);
    return () => clearTimeout(id);
  }, [phase, picked, confirmPicks]);

  // —— 牌轮走马灯（rAF 原生驱动）——
  useEffect(() => {
    if (
      phase !== 'fanned' ||
      paused ||
      picked.length >= needPick ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (!last) last = now;
      const delta = Math.min(64, now - last);
      last = now;
      updateScroll(scrollRef.current + (delta / 1000) * CAROUSEL_SPEED);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, picked.length, needPick, updateScroll]);

  const onWheel = (e: React.WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta) {
      updateScroll(scrollRef.current + Math.sign(delta) * Math.min(1, Math.abs(delta) / 32));
    }
  };

  const onCardHover = (i: number) => {
    if (resumeRef.current) {
      clearTimeout(resumeRef.current);
      resumeRef.current = null;
    }
    setPaused(true);
    setHover(i);
    if (sensed.has(i)) {
      playSound('spread');
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(12);
    }
  };

  const onCardLeave = () => {
    setHover(null);
    setPaused(false);
  };

  // 选中卡牌瞬间：在指尖/牌心绽放 14 枚细碎金色星尘微粒（零额外 DOM 驻留）
  const spawnPickSparks = (cardIdx: number) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sourceNode = cardNodesRef.current.get(cardIdx);
    if (!sourceNode) return;
    const rect = sourceNode.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    for (let k = 0; k < 14; k++) {
      const spark = document.createElement('span');
      spark.className = 'pick-click-spark';
      const angle = (k / 14) * Math.PI * 2 + (k % 3) * 0.22;
      const dist = 36 + (k % 4) * 18;
      const size = k % 3 === 0 ? 8 : 5;
      spark.style.left = `${cx}px`;
      spark.style.top = `${cy}px`;
      spark.style.width = `${size}px`;
      spark.style.height = `${size}px`;
      document.body.appendChild(spark);

      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 14;
      const anim = spark.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1 },
          { transform: `translate(calc(-50% + ${(tx * 0.7).toFixed(1)}px), calc(-50% + ${(ty * 0.7).toFixed(1)}px)) scale(1.15)`, opacity: 0.9, offset: 0.45 },
          { transform: `translate(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px)) scale(0)`, opacity: 0 },
        ],
        {
          duration: 460 + (k % 3) * 70,
          easing: 'cubic-bezier(0.16, 0.84, 0.3, 1)',
          fill: 'forwards',
        }
      );
      anim.onfinish = () => spark.remove();
      anim.oncancel = () => spark.remove();
    }
  };

  // FLIP 物理飞牌：从走马灯里被点中的那张牌原位置起飞，沿抛物线弧度精准落入底部对应牌槽
  const flyCardToSlot = (cardIdx: number, slotOrder: number) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sourceNode = cardNodesRef.current.get(cardIdx);
    const targetSlots = layoutRef.current?.querySelectorAll<HTMLElement>('.pick-tableau-target');
    const targetNode = targetSlots?.[slotOrder];
    if (!sourceNode || !targetNode) return;

    const from = sourceNode.getBoundingClientRect();
    const to = targetNode.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'flying-pick-ghost';
    ghost.style.left = `${from.left}px`;
    ghost.style.top = `${from.top}px`;
    ghost.style.width = `${from.width}px`;
    ghost.style.height = `${from.height}px`;
    document.body.appendChild(ghost);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scaleEnd = Math.max(0.45, to.width / Math.max(1, from.width));

    const anim = ghost.animate(
      [
        {
          transform: 'translate3d(0, 0, 0) scale(1.06) rotateZ(0deg)',
          opacity: 1,
          filter: 'drop-shadow(0 12px 24px rgba(236, 192, 118, 0.55))',
        },
        {
          transform: `translate3d(${(dx * 0.48).toFixed(1)}px, ${(dy * 0.35 - 42).toFixed(1)}px, 0) scale(${((1.06 + scaleEnd) * 0.54).toFixed(3)}) rotateZ(${dx >= 0 ? 7 : -7}deg)`,
          opacity: 1,
          offset: 0.45,
          filter: 'drop-shadow(0 24px 36px rgba(236, 192, 118, 0.65))',
        },
        {
          transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scaleEnd.toFixed(3)}) rotateX(48deg) rotateZ(0deg)`,
          opacity: 0.12,
          filter: 'drop-shadow(0 4px 12px rgba(236, 192, 118, 0.25))',
        },
      ],
      {
        duration: 420,
        easing: 'cubic-bezier(0.22, 0.88, 0.32, 1)',
        fill: 'forwards',
      }
    );
    anim.onfinish = () => ghost.remove();
    anim.oncancel = () => ghost.remove();
  };

  // 甩动惯性滑行 + 磁吸落定（真实阻尼物理，告别生硬截断）
  const startInertiaGlide = (initialVelocity: number) => {
    if (inertiaRafRef.current) cancelAnimationFrame(inertiaRafRef.current);
    velocityRef.current = Math.max(-18, Math.min(18, initialVelocity));

    if (Math.abs(velocityRef.current) < 0.35) {
      updateScroll(Math.round(scrollRef.current));
      setPaused(false);
      return;
    }

    let last = 0;
    const step = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      updateScroll(scrollRef.current + velocityRef.current * dt);
      // 指数阻尼摩擦，越接近静止越柔和磁吸到整数牌位
      velocityRef.current *= Math.pow(0.045, dt);

      if (Math.abs(velocityRef.current) > 0.28) {
        inertiaRafRef.current = requestAnimationFrame(step);
      } else {
        inertiaRafRef.current = 0;
        const target = Math.round(scrollRef.current);
        const snapStart = scrollRef.current;
        const snapT0 = now;
        const snapAnim = (tNow: number) => {
          const p = Math.min(1, (tNow - snapT0) / 190);
          const eased = 1 - Math.pow(1 - p, 3);
          updateScroll(snapStart + (target - snapStart) * eased);
          if (p < 1) {
            inertiaRafRef.current = requestAnimationFrame(snapAnim);
          } else {
            inertiaRafRef.current = 0;
            setPaused(false);
          }
        };
        inertiaRafRef.current = requestAnimationFrame(snapAnim);
      }
    };
    inertiaRafRef.current = requestAnimationFrame(step);
  };

  const pick = (i: number) => {
    if (phase !== 'fanned' || picked.length >= needPick) return;
    if (picked.includes(i)) {
      setPicked((prev) => prev.filter((x) => x !== i));
      return;
    }
    const next = [...picked, i];
    spawnPickSparks(i);
    flyCardToSlot(i, next.length - 1);
    playSound('pick', next.length - 1);
    setPicked(next);
    setPaused(true);
    updateScroll(i);
    if (next.length === needPick) {
      const copy = layoutRef.current?.querySelector<HTMLElement>('.pick-copy');
      if (copy) copy.style.minHeight = `${copy.getBoundingClientRect().height}px`;
      setHover(null);
      setTimeout(() => playSound('complete'), 280);
      setPhase('settling');
    } else {
      resumeRef.current = setTimeout(() => {
        setHover(null);
        setPaused(false);
      }, 540);
    }
  };

  // —— 第1步 UI ——
  if (phase === 'charging') {
    return (
      <div className="draw-intro w-full fade-in-up text-center" data-charging={holding}>
        {redrawNotice && <p className="redraw-banner">✦ {t.redrawNotice}</p>}
        <div className="draw-stars" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <h1 className="draw-title" id="draw-instruction">
          <span className="charge-hint-desktop">{t.chargeClickHint}</span>
          <span className="charge-hint-touch">{t.chargeHint}</span>
        </h1>
        <div className="charge-stage flex justify-center">
          <button
            type="button"
            ref={deckRef}
            className="charge-deck-button select-none"
            data-holding={holding}
            style={{ touchAction: 'none' }}
            onPointerDown={onChargePointerDown}
            onPointerUp={onChargePointerUp}
            onPointerCancel={endCharge}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              if (e.detail === 0) startCharge(true);
            }}
            onKeyDown={onChargeKeyDown}
            aria-labelledby="draw-instruction"
          >
            <div className="charge-orbit relative">
              <svg
                className="charge-mandala-ring"
                viewBox="-130 -130 260 260"
                fill="none"
                aria-hidden="true"
              >
                {/* 外环 12 宫刻度与虚线星轨 */}
                <g className="charge-mandala-outer">
                  <circle r="118" stroke="currentColor" strokeWidth="0.65" opacity="0.34" />
                  <circle r="112" stroke="currentColor" strokeWidth="0.85" strokeDasharray="2 6" opacity="0.52" />
                  {Array.from({ length: 24 }, (_, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1="-118"
                      x2="0"
                      y2={idx % 2 === 0 ? '-109' : '-113'}
                      stroke="currentColor"
                      strokeWidth={idx % 6 === 0 ? '1.2' : '0.6'}
                      opacity={idx % 6 === 0 ? '0.85' : '0.42'}
                      transform={`rotate(${idx * 15})`}
                    />
                  ))}
                  {[0, 90, 180, 270].map((deg) => (
                    <path
                      key={deg}
                      transform={`rotate(${deg})`}
                      d="M0 -127 L3.6 -116 0 -108 -3.6 -116 Z"
                      fill="currentColor"
                      opacity="0.82"
                    />
                  ))}
                </g>

                {/* 中环逆向八芒神圣几何阵（随蓄力 --aura 点亮） */}
                <g className="charge-mandala-inner">
                  <rect x="-71" y="-71" width="142" height="142" stroke="currentColor" strokeWidth="0.75" opacity="0.48" />
                  <rect
                    x="-71"
                    y="-71"
                    width="142"
                    height="142"
                    stroke="currentColor"
                    strokeWidth="0.75"
                    opacity="0.48"
                    transform="rotate(45)"
                  />
                  <circle r="100" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1.5 5" opacity="0.4" />
                </g>

                {/* 蓄力进度金环 */}
                <circle r="90" stroke="currentColor" strokeWidth="0.7" strokeDasharray="2 5" opacity="0.32" />
                <circle
                  ref={ringCircleRef}
                  r="90"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="565.48"
                  strokeDashoffset="565.48"
                  transform="rotate(-90)"
                  className="charge-mandala-progress"
                />
              </svg>
              {[4, 3, 2, 1, 0].map((depth) => (
                <span
                  key={depth}
                  aria-hidden="true"
                  className={depth ? 'draw-leaf' : 'draw-face'}
                  style={{ '--depth': depth } as React.CSSProperties}
                />
              ))}
            </div>
          </button>
        </div>
      </div>
    );
  }

  // —— 第2/3步 UI：走马灯牌轮（gathering 时进入飞拢高潮，handoff 柔和溶隐衔接翻牌页）——
  const gathering = phase === 'gathering' || phase === 'handoff';
  return (
    <div
      className="pick-layout w-full text-center"
      ref={layoutRef}
      data-opening={phase === 'opening'}
      data-completing={phase === 'settling' || gathering}
      data-handoff={phase === 'handoff'}
    >
      <div className="pick-copy">
        {redrawNotice && !gathering && <p className="redraw-banner">✦ {t.redrawNotice}</p>}
        <div aria-hidden="true" className="draw-stars">
          <i />
          <i />
          <i />
        </div>
        <h1 className="draw-title">{gathering ? t.gathering : t.shuffleHint(needPick)}</h1>
        <p className="pick-count" aria-live="polite" aria-atomic="true">
          {gathering ? '\u00A0' : t.pickProgress(picked.length, needPick)}
        </p>
      </div>

      <div
        className={`fan-stage moon-rail relative mx-auto select-none ${gathering ? 'is-gathering' : ''}`}
        inert={phase !== 'fanned'}
        onWheel={phase === 'fanned' ? onWheel : undefined}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || phase !== 'fanned') return;
          if (e.pointerType === 'mouse') mousePosition.current = { x: e.clientX, y: e.clientY };
          clearTimer();
          gesture.current = {
            x: e.clientX,
            lastX: e.clientX,
            lastTime: e.timeStamp,
            vx: 0,
            start: scrollRef.current,
            moved: false,
            card: (e.target as Element).closest<HTMLElement>('button[data-idx]')?.dataset.idx,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          setPaused(true);
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g || !e.isPrimary) return;
          const dx = e.clientX - g.x;
          const dt = Math.max(1, e.timeStamp - g.lastTime);
          const instantVx = -((e.clientX - g.lastX) / 40) / (dt / 1000);
          g.vx = g.vx * 0.65 + instantVx * 0.35;
          g.lastX = e.clientX;
          g.lastTime = e.timeStamp;
          if (!g.moved && Math.abs(dx) > 8) {
            g.moved = true;
            setDragging(true);
          }
          if (g.moved) updateScroll(g.start - dx / 40);
        }}
        onPointerUp={(e) => {
          const g = gesture.current;
          if (!g || !e.isPrimary) return;
          gesture.current = null;
          setDragging(false);
          if (g.moved) {
            startInertiaGlide(g.vx);
          } else {
            setPaused(false);
            if (g.card !== undefined) pick(Number(g.card));
          }
        }}
        onPointerCancel={() => {
          gesture.current = null;
          setDragging(false);
          setPaused(false);
        }}
      >
        <div className="moon-rail-track">
          {visibleIndices.map((i) => {
            const isPicked = picked.includes(i);
            const isHover = !gathering && hover === i;

            return (
              <button
                key={i}
                type="button"
                data-idx={i}
                ref={(node) => {
                  if (node) cardNodesRef.current.set(i, node);
                  else cardNodesRef.current.delete(i);
                }}
                onPointerMove={(e) => {
                  if (gathering || e.pointerType !== 'mouse' || e.buttons) return;
                  const previous = mousePosition.current;
                  if (previous?.x === e.clientX && previous.y === e.clientY) return;
                  mousePosition.current = { x: e.clientX, y: e.clientY };
                  if (hover !== i) onCardHover(i);
                }}
                onPointerLeave={(e) => {
                  if (!gathering && e.pointerType === 'mouse') onCardLeave();
                }}
                onClick={(e) => {
                  if (!gathering && e.detail === 0) pick(i);
                }}
                aria-label={locale === 'zh' ? `第 ${i + 1} 张牌` : `ไพ่ใบที่ ${i + 1}`}
                aria-pressed={isPicked}
                className={`fan-card absolute ${isPicked ? 'chosen' : ''} ${isHover ? 'hovered' : ''} ${
                  isHover && sensed.has(i) ? 'sensed' : ''
                }`}
              >
                {isPicked && <span className="pick-mark">{picked.indexOf(i) + 1}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <PickSlots
        spreadKey={spreadKey}
        needPick={needPick}
        picked={picked}
        locale={locale}
        onRemove={pick}
        locked={picked.length === needPick}
        gathering={gathering}
      />
      <p className="pick-help" data-started={picked.length > 0}>
        <span className="charge-hint-desktop">{t.dragHint}</span>
        <span className="charge-hint-touch">
          {locale === 'zh'
            ? '左右滑动浏览，轻点选牌，再点已选牌可撤回。'
            : 'ปัดเพื่อดูไพ่ แตะเพื่อเลือก แตะไพ่ที่เลือกซ้ำเพื่อยกเลิก'}
        </span>
      </p>
    </div>
  );
}
