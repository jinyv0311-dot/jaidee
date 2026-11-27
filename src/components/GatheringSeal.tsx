import { useId } from 'react';
import '@/app/gathering-seal.css';

// 三层逆向运转的华丽星盘魔法阵：
//   外环：72 道精密星盘刻度 + 12 宫符文节点 + 四方长矛星芒
//   中环：逆向旋转的八芒星 + 双交错神圣方阵 + 虚线星轨
//   内芯：双交错六芒星 + 太阳耀斑核心 + 爆发扩散光波环
const ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

export function GatheringSeal() {
  const glowId = useId();
  const ringGradId = useId();

  return (
    <svg
      className="gathering-seal"
      viewBox="-210 -210 420 420"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0%" stopColor="currentColor" stopOpacity=".42" />
          <stop offset="28%" stopColor="currentColor" stopOpacity=".18" />
          <stop offset="68%" stopColor="currentColor" stopOpacity=".06" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".95" />
          <stop offset="50%" stopColor="#fff4d6" stopOpacity=".92" />
          <stop offset="100%" stopColor="currentColor" stopOpacity=".85" />
        </linearGradient>
      </defs>

      {/* 底部圣光辉光晕 */}
      <circle r="204" fill={`url(#${glowId})`} className="gathering-seal-core-glow" />

      {/* 瞬间爆发扩散的两道能量波纹环 */}
      <circle r="190" fill="none" stroke="currentColor" strokeWidth="1.8" className="gathering-shockwave wave-1" />
      <circle r="190" fill="none" stroke="currentColor" strokeWidth="1.2" className="gathering-shockwave wave-2" />

      <g className="gathering-seal-body" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        {/* —— 第 1 层：外环星盘刻度 + 12 宫符文 —— */}
        <g className="gathering-seal-outer">
          <circle r="196" strokeWidth=".7" opacity=".42" />
          <circle r="190" stroke={`url(#${ringGradId})`} strokeWidth="1.45" opacity=".92" />
          <circle r="164" strokeWidth="1.05" opacity=".78" />
          <circle r="158" strokeDasharray="2 5" opacity=".52" />

          {/* 72 道星盘精细刻度 */}
          {Array.from({ length: 72 }, (_, i) => {
            const major = i % 6 === 0;
            const mid = i % 3 === 0;
            return (
              <line
                key={i}
                x1="0"
                y1="-190"
                x2="0"
                y2={major ? '-180' : mid ? '-184' : '-186.5'}
                strokeWidth={major ? '1.1' : '.65'}
                opacity={major ? '.85' : '.42'}
                transform={`rotate(${i * 5})`}
              />
            );
          })}

          {/* 12 宫星象符文圆章 + 四方长矛星芒 */}
          {ZODIAC_GLYPHS.map((glyph, i) => {
            const deg = i * 30;
            const cardinal = i % 3 === 0;
            return (
              <g key={glyph} transform={`rotate(${deg})`}>
                <circle cx="0" cy="-177" r={cardinal ? '8.5' : '6.5'} strokeWidth=".8" opacity=".68" />
                <text
                  x="0"
                  y="-173.5"
                  textAnchor="middle"
                  fill="currentColor"
                  stroke="none"
                  fontSize={cardinal ? '10.5' : '8.5'}
                  opacity=".88"
                >
                  {glyph}
                </text>
                {cardinal && (
                  <path
                    d="M0 -207 L4.8 -193 0 -187 -4.8 -193 Z"
                    fill="currentColor"
                    fillOpacity=".86"
                    stroke="none"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* —— 第 2 层：中环逆向八芒神圣几何阵 —— */}
        <g className="gathering-seal-mid">
          <circle r="146" strokeWidth=".95" opacity=".72" />
          <circle r="134" strokeDasharray="3 6" opacity=".48" />
          {/* 交错双正方形构成八芒星框 */}
          <rect x="-102" y="-102" width="204" height="204" strokeWidth="1.05" opacity=".66" />
          <rect
            x="-102"
            y="-102"
            width="204"
            height="204"
            strokeWidth="1.05"
            opacity=".66"
            transform="rotate(45)"
          />
          {/* 8 枚环绕弯月与星珠 */}
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45 + 22.5})`}>
              <circle cx="0" cy="-140" r="3.4" fill="currentColor" fillOpacity=".75" stroke="none" />
              <path d="M-9 -138 Q0 -146 9 -138" strokeWidth=".85" opacity=".58" />
            </g>
          ))}
        </g>

        {/* —— 第 3 层：内芯六芒星与耀斑星核 —— */}
        <g className="gathering-seal-inner">
          <circle r="98" strokeWidth="1.15" opacity=".82" />
          <circle r="88" strokeDasharray="1.5 4.5" opacity=".55" />
          <path
            d="M0 -96 L83.14 48 H-83.14 Z M0 96 L-83.14 -48 H83.14 Z"
            strokeWidth="1.15"
            opacity=".78"
          />
          <circle r="48" strokeWidth=".9" opacity=".68" />
          <circle r="34" strokeDasharray="2 4" opacity=".48" />
        </g>

        {/* 中心八芒启明圣星 */}
        <g className="gathering-seal-star">
          <path
            d="M0 -42 L5.5 -8 42 0 5.5 8 0 42 -5.5 8 -42 0 -5.5 -8 Z"
            fill="currentColor"
            fillOpacity=".82"
            stroke="#fff6dc"
            strokeWidth=".7"
          />
          <path
            d="M0 -24 L3.5 -5 24 0 3.5 5 0 24 -3.5 5 -24 0 -3.5 -5 Z"
            fill="#fff6dc"
            fillOpacity=".92"
            stroke="none"
            transform="rotate(45)"
          />
        </g>
      </g>
    </svg>
  );
}
