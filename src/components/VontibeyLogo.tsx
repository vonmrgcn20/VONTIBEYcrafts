interface VontibeyLogoProps {
  className?: string;
  color?: string;
  animated?: boolean;
  label?: string;
}

/**
 * Exact transparent geometric vector mark traced from the VONTIBEY crafts emblem.
 * Three independent polygon paths allow staggered entrance animations with zero background box.
 */
export function VontibeyLogo({
  className = 'w-10 h-9',
  color = 'currentColor',
  animated = false,
  label = 'VONTIBEY crafts logo',
}: VontibeyLogoProps) {
  return (
    <svg
      viewBox="0 0 618 564"
      fill="none"
      role="img"
      aria-label={label}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Top T bar + sharp vertical center stem */}
      <path
        d="M3 2 H615 L575 76 H344 V258 L307.5 326 L271 258 V76 H41 Z"
        fill={color}
        className={animated ? 'vc-logo-shard vc-logo-top' : undefined}
      />
      {/* Left slanted V wing */}
      <path
        d="M55 106 H140 L284 368 L241 443 Z"
        fill={color}
        className={animated ? 'vc-logo-shard vc-logo-left' : undefined}
      />
      {/* Right slanted V wing continuing to the bottom vertex */}
      <path
        d="M474 106 H559 L307.5 561 L265 486 Z"
        fill={color}
        className={animated ? 'vc-logo-shard vc-logo-right' : undefined}
      />
    </svg>
  );
}
