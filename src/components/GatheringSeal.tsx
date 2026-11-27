import { useId } from 'react';
import '@/app/gathering-seal.css';

// 清透神圣星轨底座：去除原先发脏的棕紫底块，改用精细镂空星环与罗盘星芒，亮/暗模式均干净利落
export function GatheringSeal() {
  const glowId = useId();
  return (
    <svg
      className="gathering-seal"
      viewBox="-140 -140 280 280"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0%" stopColor="currentColor" stopOpacity=".20" />
          <stop offset="48%" stopColor="currentColor" stopOpacity=".07" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle r="134" fill={`url(#${glowId})`} />

      <g fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        {/* 外层精密双环与星轨虚线 */}
        <circle r="124" opacity=".28" />
        <circle r="116" strokeWidth="1.05" opacity=".68" />
        <circle r="102" strokeDasharray="2 5" opacity=".42" />
        <circle r="84" opacity=".46" />

        {/* 八方刻度与菱形星点 */}
        <g className="gathering-seal-dial">
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30})`}>
              <line x1="0" y1="-116" x2="0" y2={i % 3 === 0 ? '-106' : '-111'} opacity=".62" />
              {i % 3 === 0 && (
                <path
                  d="M0 -128 L3.2 -121 0 -114 -3.2 -121 Z"
                  fill="currentColor"
                  fillOpacity=".65"
                  stroke="none"
                />
              )}
            </g>
          ))}
        </g>

        {/* 内层逆转神圣几何 */}
        <g className="gathering-seal-lattice">
          <circle r="54" strokeDasharray="1.5 4.5" opacity=".42" />
          <path d="M0 -76 L65.8 38 H-65.8 Z M0 76 L-65.8 -38 H65.8 Z" opacity=".36" />
        </g>

        {/* 中心十字启明星芒 */}
        <path
          d="M0 -24 L3.5 -3.5 24 0 3.5 3.5 0 24 -3.5 3.5 -24 0 -3.5 -3.5 Z"
          fill="currentColor"
          fillOpacity=".58"
          stroke="none"
        />
      </g>
    </svg>
  );
}
