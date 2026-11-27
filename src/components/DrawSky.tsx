'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import '../app/draw-sky.css';
import '../app/home-sky.css';

// Fixed seed keeps the starfield stable across card picks and locale switches.
function makeStars() {
  let seed = 20261124;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 120 }, (_, idx) => ({
    x: random() * 1024,
    y: random() * 572,
    r: 0.24 + random() ** 3 * 0.88,
    opacity: 0.18 + random() * 0.52,
    twinkle: idx % 7 === 0,
    delay: -(idx * 0.83).toFixed(2),
  }));
}

const stars = makeStars();
const majorTicks = Array.from({ length: 36 }, (_, i) => i * 10);
const cardinalAngles = [0, 90, 180, 270];

const corners = ['nw', 'ne', 'sw', 'se'];
const homeDust = Array.from({ length: 18 }, (_, i) => ({
  x: (i % 2 ? 73 : 2) + ((i * 13) % 24),
  y: 6 + ((i * 29) % 88),
}));

function HomeAtmosphere() {
  return (
    <div className="home-sky-atmosphere">
      <div className="home-sky-lights">
        <div className="home-sky-champagne" />
        <div className="home-sky-violet" />
      </div>
      <div className="home-sky-orbits">
        {corners.map((corner) => (
          <svg key={corner} className={`home-sky-dial home-sky-dial-${corner}`} viewBox="0 0 320 320" fill="none">
            <g className="home-sky-engraving" stroke="currentColor" strokeWidth=".5">
              <circle cx="160" cy="160" r="156" />
              <circle cx="160" cy="160" r="146" />
              <circle cx="160" cy="160" r="122" />
              <path d="M6 185Q135 122 310 152M71 37Q180 105 247 287M147 7Q145 100 78 245" opacity=".71" />
              <path d="M155 14l5-7 5 7m-5 29v-5" />
            </g>
          </svg>
        ))}
        {homeDust.map(({ x, y }, i) => (
          <i
            key={i}
            className="home-sky-mote"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              animationDelay: `-${i * 1.37}s`,
              animationDuration: `${7 + (i % 5)}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function DrawSky({ variant = 'draw' }: { variant?: 'home' | 'draw' | 'reading' }) {
  const skyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant !== 'home') return;
    const sky = skyRef.current;
    if (!sky) return;
    const media = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      sky.style.setProperty('--sky-px', `${x.toFixed(2)}px`);
      sky.style.setProperty('--sky-py', `${y.toFixed(2)}px`);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      x = ((event.clientX / window.innerWidth) * 2 - 1) * 8;
      y = ((event.clientY / window.innerHeight) * 2 - 1) * 8;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      x = y = 0;
      apply();
    };
    const sync = () => {
      window.removeEventListener('pointermove', move);
      if (media.matches) window.addEventListener('pointermove', move, { passive: true });
      else reset();
    };
    sync();
    media.addEventListener('change', sync);
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      media.removeEventListener('change', sync);
      document.documentElement.removeEventListener('pointerleave', reset);
      window.removeEventListener('pointermove', move);
      reset();
    };
  }, [variant]);

  useLayoutEffect(() => {
    if (variant !== 'draw') return;
    const sky = skyRef.current;
    const intro = sky?.nextElementSibling?.querySelector('.draw-intro');
    const stage = intro?.querySelector('.charge-stage');
    if (!sky || !intro || !stage) return;

    // Anchor the astrolabe rings to the deck's resting centre.
    const alignRings = () => {
      if (!stage.isConnected) return;
      const box = stage.getBoundingClientRect();
      sky.style.setProperty('--deck-centre-y', `${box.top + box.height / 2}px`);
    };
    alignRings();
    const observer = new ResizeObserver(alignRings);
    observer.observe(intro);
    intro.addEventListener('animationend', alignRings);
    window.addEventListener('resize', alignRings);
    window.addEventListener('scroll', alignRings, { passive: true });
    return () => {
      observer.disconnect();
      intro.removeEventListener('animationend', alignRings);
      window.removeEventListener('resize', alignRings);
      window.removeEventListener('scroll', alignRings);
    };
  }, [variant]);

  return (
    <div ref={skyRef} className="draw-sky" data-sky={variant} aria-hidden="true">
      {/* 真实星云尘埃微光层（柔和混合，中央留静谧暗区衬托卡牌） */}
      {variant !== 'home' && <div className="draw-sky-cosmos" />}
      {/* 呼吸极光氛围层（中心暖金圣坛光晕 + 边缘深紫星雾，取代原本脏黄角光与生硬紫条） */}
      {variant !== 'home' && <div className="draw-sky-aurora" />}

      {/* 繁星与星芒 */}
      <svg className="draw-sky-stars" viewBox="0 0 1024 572" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="draw-star-halo">
            <stop stopColor="#fff3d6" stopOpacity=".85" />
            <stop offset=".28" stopColor="#e8c391" stopOpacity=".42" />
            <stop offset="1" stopColor="#e4bd95" stopOpacity="0" />
          </radialGradient>
        </defs>
        {stars.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            opacity={s.opacity}
            fill="#f0e4cd"
            className={s.twinkle ? 'draw-star-twinkle' : undefined}
            style={s.twinkle ? ({ animationDelay: `${s.delay}s` } as React.CSSProperties) : undefined}
          />
        ))}
        {[
          [118, 92, 6.5],
          [896, 86, 6],
          [842, 462, 5.5],
          [164, 448, 5],
          [768, 218, 4],
          [246, 178, 4],
        ].map(([x, y, r]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <circle r={r} fill="url(#draw-star-halo)" />
            <circle r={r / 4.5} fill="#fff6e3" />
          </g>
        ))}
      </svg>

      {/* 中央精密星盘（细金线 + 星轨虚线 + 黄道刻度 + 四方罗盘星芒） */}
      <svg className="draw-sky-orbits" viewBox="0 0 700 700" fill="none">
        {/* 内外静态精细环 */}
        <circle cx="350" cy="350" r="118" stroke="#e9c89b" strokeWidth=".55" opacity=".24" />
        <circle cx="350" cy="350" r="158" stroke="#c8addb" strokeWidth=".5" strokeDasharray="1.5 5.5" opacity=".22" />
        <circle cx="350" cy="350" r="206" stroke="#e9c89b" strokeWidth=".6" opacity=".28" />
        <circle cx="350" cy="350" r="214" stroke="#e9c89b" strokeWidth=".45" opacity=".14" />
        <circle cx="350" cy="350" r="268" stroke="#b59ac9" strokeWidth=".5" strokeDasharray="2 7" opacity=".18" />
        <circle cx="350" cy="350" r="324" stroke="#e9c89b" strokeWidth=".5" opacity=".16" />

        {/* 十字细微天球经纬虚线 */}
        <line x1="350" y1="18" x2="350" y2="682" stroke="#e9c89b" strokeWidth=".4" strokeDasharray="2 8" opacity=".11" />
        <line x1="18" y1="350" x2="682" y2="350" stroke="#e9c89b" strokeWidth=".4" strokeDasharray="2 8" opacity=".11" />

        {/* 黄道环 36 刻度线 */}
        <g stroke="#ebd0a6" strokeWidth=".5" opacity=".24">
          {majorTicks.map((deg) => (
            <line
              key={deg}
              x1="350"
              y1={deg % 30 === 0 ? '138' : '141'}
              x2="350"
              y2="144"
              transform={`rotate(${deg} 350 350)`}
            />
          ))}
        </g>

        {/* 四方星芒节点 */}
        {cardinalAngles.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 350 350)`}>
            <path
              d="M350 137 l2.2 5.8 l5.8 2.2 l-5.8 2.2 l-2.2 5.8 l-2.2 -5.8 l-5.8 -2.2 l5.8 -2.2 Z"
              fill="#f3dab0"
              opacity=".42"
            />
          </g>
        ))}

        {/* 缓慢逆向运转的双层星轨珠点 */}
        <g className="draw-orbit-index">
          <g transform="rotate(28 350 350)">
            <circle cx="350" cy="144" r="2.1" fill="#f7e2bc" opacity=".78" />
            <circle cx="350" cy="556" r="1.5" fill="#d4bee4" opacity=".62" />
          </g>
        </g>
        <g className="draw-orbit-index">
          <g transform="rotate(142 350 350)">
            <circle cx="350" cy="82" r="1.8" fill="#efd4a8" opacity=".66" />
            <circle cx="350" cy="618" r="1.4" fill="#efd4a8" opacity=".48" />
            <path d="M92 346 a6 6 0 1 0 0 8 a4.8 4.8 0 1 1 0 -8Z" fill="#f2d9ae" opacity=".55" />
          </g>
        </g>
      </svg>

      {/* 对角微雕浑天仪弧线（仅左上与右下轻描淡写，告别四角靶心堆砌） */}
      {(['nw', 'se'] as const).map((corner) => (
        <svg key={corner} className={`draw-sky-dial draw-sky-dial-${corner}`} viewBox="0 0 320 320" fill="none">
          <g stroke="currentColor" strokeWidth=".55">
            <circle cx="160" cy="160" r="154" opacity=".7" />
            <circle cx="160" cy="160" r="138" strokeDasharray="2 6" opacity=".5" />
            <circle cx="160" cy="160" r="112" opacity=".45" />
            <path d="M12 178Q138 118 308 150M68 34Q178 106 248 286" opacity=".42" />
          </g>
        </svg>
      ))}

      <HomeAtmosphere />
    </div>
  );
}
