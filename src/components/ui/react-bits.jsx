import { useEffect, useRef, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

/**
 * React Bits — ClickSpark
 * Renders a crisp radial gold spark burst wherever the user clicks inside the app.
 */
export function ClickSpark({
  children,
  sparkColor = '#D4AF37',
  sparkSize = 10,
  sparkRadius = 18,
  sparkCount = 8,
  duration = 420,
  className,
}) {
  const [sparks, setSparks] = useState([]);
  const idRef = useRef(0);

  const handlePointerDown = useCallback(
    (e) => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      const id = ++idRef.current;
      const x = e.clientX;
      const y = e.clientY;
      setSparks((prev) => [...prev.slice(-6), { id, x, y }]);
      setTimeout(() => {
        setSparks((prev) => prev.filter((s) => s.id !== id));
      }, duration);
    },
    [duration]
  );

  return (
    <div onPointerDown={handlePointerDown} className={cn('relative', className)}>
      {children}
      <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
        {sparks.map((s) => (
          <div
            key={s.id}
            style={{ left: s.x, top: s.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            {Array.from({ length: sparkCount }).map((_, idx) => {
              const angle = (360 / sparkCount) * idx;
              return (
                <span
                  key={idx}
                  style={{
                    '--spark-angle': `${angle}deg`,
                    '--spark-dist': `${sparkRadius}px`,
                    '--spark-len': `${sparkSize}px`,
                    '--spark-dur': `${duration}ms`,
                    backgroundColor: sparkColor,
                  }}
                  className="click-spark-ray"
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * React Bits — SpotlightCard
 * Interactive cursor-tracking gold radial spotlight sheen + subtle 3D pointer tilt.
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor = 'rgba(212, 175, 55, 0.16)',
  tilt = true,
  as: Tag = 'div',
  ...props
}) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0, opacity: 0, rx: 0, ry: 0 });

  const handleMouseMove = (e) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let rx = 0;
    let ry = 0;
    if (tilt && rect.width > 0 && rect.height > 0) {
      const nx = (x / rect.width - 0.5) * 2;
      const ny = (y / rect.height - 0.5) * 2;
      rx = Number((-ny * 2.6).toFixed(2));
      ry = Number((nx * 2.6).toFixed(2));
    }
    setPos({ x, y, opacity: 1, rx, ry });
  };

  return (
    <Tag
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((p) => ({ ...p, opacity: 0, rx: 0, ry: 0 }))}
      style={
        tilt
          ? {
              transform: `perspective(900px) rotateX(${pos.rx}deg) rotateY(${pos.ry}deg)`,
              transition: pos.opacity ? 'transform 120ms ease-out' : 'transform 320ms ease-out',
              willChange: pos.opacity ? 'transform' : 'auto',
            }
          : undefined
      }
      className={cn('ezehub-floating-wave-box relative overflow-hidden', className)}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.opacity,
          background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />
      <div className="relative z-[1]">{children}</div>
    </Tag>
  );
}

/**
 * React Bits — ShinyText
 * Metallic sweeping champagne-gold shimmer across text.
 */
export function ShinyText({ children, className }) {
  return (
    <span className={cn('shiny-gold-text inline-block', className)}>
      {children}
    </span>
  );
}

/**
 * React Bits — CountUp
 * Smooth animated number counter for numeric KPIs.
 */
export function CountUp({ to, duration = 650, prefix = '', suffix = '' }) {
  const numeric = Number(to);
  const isNum = Number.isFinite(numeric) && to !== '' && to !== null && to !== undefined;
  const [val, setVal] = useState(isNum ? 0 : to);

  useEffect(() => {
    if (!isNum) {
      setVal(to);
      return;
    }
    let start = null;
    let raf;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = numeric % 1 !== 0 ? (numeric * eased).toFixed(1) : Math.round(numeric * eased);
      setVal(current);
      if (progress < 1) raf = requestAnimationFrame(step);
      else setVal(numeric);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numeric, isNum, to, duration]);

  if (!isNum) return <>{to}</>;
  return <>{`${prefix}${val}${suffix}`}</>;
}

/**
 * React Bits — FloatingVariation
 * Gentle multi-axis floating micro-motion wrapper.
 */
export function FloatingVariation({ children, variant = 'a', className }) {
  return (
    <div className={cn(variant === 'b' ? 'animate-float-b' : 'animate-float-a', className)}>
      {children}
    </div>
  );
}

/**
 * React Bits — Magnet
 * Subtle magnetic cursor attraction for interactive buttons and pills.
 */
export function Magnet({ children, strength = 0.18, className }) {
  const ref = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const onMove = (e) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: dx, y: dy });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className={cn('inline-block transition-transform duration-200 ease-out', className)}
    >
      {children}
    </div>
  );
}
