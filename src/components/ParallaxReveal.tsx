import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';

interface ParallaxRevealProps {
  children: ReactNode;
  className?: string;
  /** Vertical entrance offset in pixels (positive slides up, negative slides down). */
  distance?: number;
  /** Stagger delay in milliseconds. */
  delay?: number;
  /** Fade/slide entrance duration in milliseconds. */
  duration?: number;
  /** Gentle continuous parallax offset while in viewport (0 disables drift). */
  parallaxSpeed?: number;
  /** Subtle starting scale for the entrance animation. */
  initialScale?: number;
  /** Optional CSS style merged safely. */
  style?: CSSProperties;
}

/**
 * Combines a smooth GPU-composited fade-in reveal (IntersectionObserver)
 * with continuous vertical scroll parallax (requestAnimationFrame).
 * Transitions cleanly from entrance glide to lag-free scroll tracking.
 * Honors prefers-reduced-motion so content is always immediately legible.
 */
export function ParallaxReveal({
  children,
  className = '',
  distance = 30,
  delay = 0,
  duration = 700,
  parallaxSpeed = 0.04,
  initialScale = 0.975,
  style,
}: ParallaxRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);
  const [driftY, setDriftY] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) {
      setReducedMotion(true);
      setVisible(true);
      setSettled(true);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      setVisible(true);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.05,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(el);

    let rafId = 0;
    const updateParallax = () => {
      if (parallaxSpeed !== 0 && ref.current) {
        const r = ref.current.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const delta = r.top + r.height / 2 - vh / 2;
        const clamped = Math.max(-28, Math.min(28, -delta * parallaxSpeed));
        setDriftY(clamped);
      }
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [parallaxSpeed]);

  useEffect(() => {
    if (!visible || settled || reducedMotion) return;
    const timer = window.setTimeout(() => setSettled(true), duration + delay + 80);
    return () => window.clearTimeout(timer);
  }, [visible, settled, reducedMotion, duration, delay]);

  const translateY = reducedMotion
    ? 0
    : visible
      ? driftY
      : distance + driftY * 0.35;
  const scale = reducedMotion ? 1 : visible ? 1 : initialScale;

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        opacity: reducedMotion ? 1 : visible ? 1 : 0,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale})`,
        transitionProperty: settled ? 'none' : 'opacity, transform',
        transitionDuration: settled ? '0ms' : `${duration}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        transitionDelay: settled ? '0ms' : `${delay}ms`,
        willChange: reducedMotion ? 'auto' : 'transform, opacity',
      }}
    >
      {children}
    </div>
  );
}
