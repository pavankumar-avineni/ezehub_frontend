import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, select, textarea, label[for], [data-cursor="interactive"]';

/**
 * InteractiveCursor
 * Lightweight GPU-accelerated custom cursor, trailing ring, hover expansion,
 * color transformation, and global CSS spotlight/parallax variables (--mx, --my, --px, --py).
 * Automatically pauses rAF when settled and disables on touch/reduced-motion devices.
 */
export function InteractiveCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia?.('(pointer: fine)')?.matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!finePointer || reduced) return;

    setEnabled(true);
    const root = document.documentElement;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let ringX = targetX;
    let ringY = targetY;
    let rafId = 0;
    let active = false;
    let visible = false;
    let hovering = false;
    let pressed = false;

    const applyClasses = () => {
      const dot = dotRef.current;
      const ring = ringRef.current;
      if (!dot || !ring) return;
      dot.style.opacity = visible ? '1' : '0';
      ring.style.opacity = visible ? '1' : '0';
      ring.dataset.hover = hovering ? 'true' : 'false';
      ring.dataset.pressed = pressed ? 'true' : 'false';
      dot.dataset.hover = hovering ? 'true' : 'false';
    };

    const tick = () => {
      const dx = targetX - ringX;
      const dy = targetY - ringY;
      ringX += dx * 0.18;
      ringY += dy * 0.18;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${pressed ? 0.8 : hovering ? 0.5 : 1})`;
      }
      if (ringRef.current) {
        const scale = pressed ? 0.85 : hovering ? 1.65 : 1;
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${scale})`;
      }

      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
        rafId = requestAnimationFrame(tick);
      } else {
        ringX = targetX;
        ringY = targetY;
        active = false;
      }
    };

    const schedule = () => {
      if (!active) {
        active = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
      }

      const px = (targetX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const py = (targetY / Math.max(1, window.innerHeight) - 0.5) * 2;
      root.style.setProperty('--mx', `${targetX}px`);
      root.style.setProperty('--my', `${targetY}px`);
      root.style.setProperty('--px', px.toFixed(3));
      root.style.setProperty('--py', py.toFixed(3));

      const isOverInteractive = Boolean(e.target?.closest?.(INTERACTIVE_SELECTOR));
      if (isOverInteractive !== hovering) {
        hovering = isOverInteractive;
      }
      applyClasses();
      schedule();
    };

    const onDown = () => {
      pressed = true;
      applyClasses();
      schedule();
    };
    const onUp = () => {
      pressed = false;
      applyClasses();
      schedule();
    };
    const onLeave = () => {
      visible = false;
      applyClasses();
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9998] overflow-hidden">
      <div ref={ringRef} className="ezehub-cursor-ring" />
      <div ref={dotRef} className="ezehub-cursor-dot" />
    </div>
  );
}

/**
 * LiveParticles
 * Lightweight 60fps HTML5 canvas Galaxy Particle Field:
 * depth-layered twinkling stars, slow orbital galaxy drift, and constellation filaments.
 * Auto-pauses when tab is hidden and respects prefers-reduced-motion.
 */
function LiveParticles() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const pointer = { x: -9999, y: -9999 };
    const COUNT = window.innerWidth < 768 ? 20 : 40;
    const particles = Array.from({ length: COUNT }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 0.12 + Math.random() * 0.65;
      return {
        angle,
        dist,
        speed: (0.00025 + Math.random() * 0.00055) * (i % 2 === 0 ? 1 : -0.65),
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: 0.9 + (i % 4) * 0.55,
        phase: Math.random() * Math.PI * 2,
        gold: i % 3 !== 0,
      };
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };

    const render = (ts = 0) => {
      if (document.visibilityState === 'hidden') {
        rafId = requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.classList.contains('dark');
      const cx = width * 0.5;
      const cy = height * 0.45;
      const radiusBase = Math.max(width, height) * 0.68;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.angle += p.speed;
        const gx = cx + Math.cos(p.angle) * (p.dist * radiusBase);
        const gy = cy + Math.sin(p.angle) * (p.dist * radiusBase * 0.62);
        p.x += (gx - p.x) * 0.015 + p.vx * 0.35;
        p.y += (gy - p.y) * 0.015 + p.vy * 0.35;

        // Gentle cursor halo repulsion
        const mdx = pointer.x - p.x;
        const mdy = pointer.y - p.y;
        const mdist = Math.hypot(mdx, mdy);
        if (mdist > 1 && mdist < 150) {
          p.x -= (mdx / mdist) * 0.45;
          p.y -= (mdy / mdist) * 0.45;
        }

        const twinkle = 0.55 + 0.45 * Math.sin(ts * 0.002 + p.phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? isDark
            ? `rgba(212, 175, 55, ${(0.55 * twinkle).toFixed(3)})`
            : `rgba(184, 134, 11, ${(0.34 * twinkle).toFixed(3)})`
          : isDark
          ? `rgba(244, 244, 245, ${(0.3 * twinkle).toFixed(3)})`
          : `rgba(24, 24, 27, ${(0.18 * twinkle).toFixed(3)})`;
        ctx.fill();

        // Constellation filaments between nearby galaxy particles
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            const alpha = (1 - dist / 135) * (isDark ? 0.16 : 0.1);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(212, 175, 55, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', onMove, { passive: true });
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />;
}

/**
 * LiveAtmosphere
 * Lightweight fixed backdrop combining:
 * - Aurora background gradient
 * - Live particle & abstract geometric constellation canvas
 * - Abstract drifting geometric rings
 * - Floating glow orbs with mouse parallax (--px, --py)
 * - Mouse-following Champagne Gold gradient blob (--mx, --my)
 * - Subtle SVG noise/grain texture
 * - Shared SVG displacement filter for hover image distortion
 */
export function LiveAtmosphere() {
  return (
    <>
      {/* Shared lightweight SVG filter for hover-based image distortion */}
      <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0 opacity-0">
        <defs>
          <filter id="ezehub-liquid-distort" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.018 0.024"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Aurora wash */}
        <div className="ezehub-aurora" />

        {/* Flowing Silk Waves across all pages */}
        <div className="ezehub-page-waves">
          <svg className="ezehub-global-wave ezehub-global-wave-1" viewBox="0 0 1440 600" preserveAspectRatio="none">
            <path d="M0,180 C320,300 640,60 960,210 C1180,310 1320,160 1440,220 L1440,600 L0,600 Z" />
          </svg>
          <svg className="ezehub-global-wave ezehub-global-wave-2" viewBox="0 0 1440 600" preserveAspectRatio="none">
            <path d="M0,320 C280,190 620,420 980,260 C1180,170 1340,280 1440,240 L1440,600 L0,600 Z" />
          </svg>
        </div>

        {/* Live galaxy particle & constellation canvas */}
        <LiveParticles />

        {/* Abstract drifting geometric rings */}
        <div className="ezehub-abstract-ring ezehub-abstract-ring-1" />
        <div className="ezehub-abstract-ring ezehub-abstract-ring-2" />

        {/* Parallax Floating Glow Orbs */}
        <div className="ezehub-orb ezehub-orb-1" />
        <div className="ezehub-orb ezehub-orb-2" />

        {/* Mouse-following gradient spotlight blob */}
        <div className="ezehub-mouse-blob" />

        {/* Ultra-lightweight Noise / Grain overlay */}
        <div className="ezehub-grain" />
      </div>
    </>
  );
}

/**
 * CursorText
 * Cursor-aware text illumination: sweeps a crisp Champagne Gold spotlight
 * across the text as the pointer moves over it.
 */
export function CursorText({ children, className }) {
  const ref = useRef(null);
  const [coords, setCoords] = useState({ x: 50, y: 50, active: false });

  const handleMove = (e) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setCoords({
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100,
      active: true,
    });
  };

  return (
    <span
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((c) => ({ ...c, active: false }))}
      style={
        coords.active
          ? {
              backgroundImage: `radial-gradient(120px circle at ${coords.x}% ${coords.y}%, #FFF3C4 0%, #D4AF37 42%, currentColor 82%)`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }
          : undefined
      }
      className={cn('inline-block transition-[color] duration-200', className)}
    >
      {children}
    </span>
  );
}

/**
 * DistortMedia
 * Lightweight hover-based image/visual distortion using SVG displacement + smooth zoom.
 */
export function DistortMedia({ children, className }) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      data-cursor="interactive"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn('relative overflow-hidden transition-transform duration-500 ease-out', hovered && 'scale-[1.015]', className)}
      style={{ filter: hovered ? 'url(#ezehub-liquid-distort)' : 'none' }}
    >
      {children}
    </div>
  );
}

/**
 * PageTransition
 * Smooth, lightweight GPU-composited route entrance transition.
 */
export function PageTransition({ routeKey, children, className }) {
  return (
    <div key={routeKey} className={cn('ezehub-page-enter', className)}>
      {children}
    </div>
  );
}
