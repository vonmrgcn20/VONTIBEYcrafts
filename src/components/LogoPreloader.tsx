import { useEffect, useState } from 'react';
import { VontibeyLogo } from './VontibeyLogo';

interface LogoPreloaderProps {
  onComplete?: () => void;
}

export function LogoPreloader({ onComplete }: LogoPreloaderProps) {
  const [phase, setPhase] = useState<'enter' | 'exit' | 'done'>('enter');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const exitDelay = prefersReduced ? 350 : 1250;
    const doneDelay = prefersReduced ? 550 : 1780;

    const exitTimer = window.setTimeout(() => setPhase('exit'), exitDelay);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, doneDelay);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden={phase === 'exit'}
      aria-label="Loading VONTIBEY crafts"
      role="status"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#38383a]/95 backdrop-blur-md transition-opacity duration-500 ease-out pointer-events-none ${
        phase === 'exit' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div
        className={`relative flex items-center justify-center transition-transform duration-500 ease-out ${
          phase === 'exit' ? 'scale-110 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <VontibeyLogo
          animated
          color="#f6f4f1"
          className="w-28 h-24 sm:w-36 sm:h-32 vc-logo-breathe drop-shadow-[0_12px_32px_rgba(139,30,36,0.45)]"
        />
      </div>
    </div>
  );
}
