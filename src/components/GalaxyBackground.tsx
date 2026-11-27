'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';

export function GalaxyBackground({ showDial }: { showDial: boolean }) {
  const bgRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;

    const renderPosition = () => {
      const el = bgRef.current;
      if (el) {
        el.style.setProperty('--galaxy-x', `${targetX}px`);
        el.style.setProperty('--galaxy-y', `${targetY}px`);
      }
      frame = 0;
    };

    const queuePosition = () => {
      if (!frame) frame = window.requestAnimationFrame(renderPosition);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      targetX = x * -34;
      targetY = y * -26;
      queuePosition();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      queuePosition();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="galaxy-bg">
      <div ref={bgRef} className="galaxy-image">
        <Image
          src="/sanctuary-dark.webp"
          alt=""
          fill
          sizes="100vw"
          quality={85}
          className="object-cover"
        />
      </div>
      <div className="galaxy-vignette" />
      {showDial && <div className="sky-dials">{['nw', 'ne', 'sw'].map(corner => (
        <div key={corner} className={`sky-dial ${corner}`}><i /></div>
      ))}</div>}
    </div>
  );
}
