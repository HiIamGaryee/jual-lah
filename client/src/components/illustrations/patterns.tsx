/**
 * Decorative background patterns (pure SVG, absolutely positioned).
 *
 * Patterns are clipped inside their parent (parent must be `relative
 * overflow-hidden`), sit behind content (z-0 vs content z-10), never
 * intercept pointer events (`pointer-events-none`), and must not reduce text
 * readability — keep them low-contrast and selective.
 */
import { cn } from '@/lib/utils';
import { BRAND_COLORS } from './index';

interface PatternProps {
  className?: string;
  /** Stroke color; defaults to a translucent navy that works on cream. */
  color?: string;
}

function PatternSvg({
  className,
  color = 'rgba(0, 40, 61, 0.10)',
  viewBox,
  children,
}: PatternProps & { viewBox: string; children: React.ReactNode }): JSX.Element {
  void color;
  return (
    <svg
      viewBox={viewBox}
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
      preserveAspectRatio="xMidYMid slice"
    >
      {children}
    </svg>
  );
}

/** Concentric circles radiating from a corner. */
export function PatternConcentricCircles({ className, color }: PatternProps): JSX.Element {
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 200">
      {[30, 55, 80, 105].map((r) => (
        <circle key={r} cx="200" cy="0" r={r} fill="none" stroke={color} strokeWidth="3" />
      ))}
    </PatternSvg>
  );
}

/** Curved contour lines flowing across the surface. */
export function PatternContours({ className, color }: PatternProps): JSX.Element {
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {[0, 18, 36, 54].map((offset) => (
        <path
          key={offset}
          d={`M-10 ${60 + offset} q50 ${-24} 100 0 t110 0`}
          fill="none"
          stroke={color}
          strokeWidth="3"
        />
      ))}
    </PatternSvg>
  );
}

/** Abstract four-point stars. */
export function PatternStars({ className, color }: PatternProps): JSX.Element {
  const star = (cx: number, cy: number, r: number, key: string) => (
    <path
      key={key}
      d={`M${cx} ${cy - r} Q${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} Q${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} Q${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} Q${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r} Z`}
      fill={color}
    />
  );
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {star(30, 30, 16, 'a')}
      {star(90, 80, 22, 'b')}
      {star(160, 30, 14, 'c')}
    </PatternSvg>
  );
}

/** Organic wave lines near the bottom edge. */
export function PatternWaves({ className, color }: PatternProps): JSX.Element {
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {[86, 98, 110].map((y, index) => (
        <path
          key={y}
          d={`M-10 ${y} q25 ${index % 2 === 0 ? -12 : 12} 50 0 t50 0 t50 0 t50 0`}
          fill="none"
          stroke={color}
          strokeWidth="3"
        />
      ))}
    </PatternSvg>
  );
}

/** Diagonal rounded bars. */
export function PatternDiagonals({ className, color }: PatternProps): JSX.Element {
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {[-40, -10, 20, 50].map((offset) => (
        <rect
          key={offset}
          x={offset}
          y="-40"
          width="14"
          height="220"
          rx="7"
          fill={color}
          transform="rotate(24 100 60)"
        />
      ))}
    </PatternSvg>
  );
}

/** Layered rounded rectangles stacked in a corner. */
export function PatternLayeredRects({ className, color }: PatternProps): JSX.Element {
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {[
        { x: 120, y: 10, w: 90, h: 60 },
        { x: 140, y: 30, w: 80, h: 54 },
        { x: 160, y: 50, w: 70, h: 48 },
      ].map((rect, index) => (
        <rect
          key={index}
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={rect.h}
          rx="16"
          fill="none"
          stroke={color}
          strokeWidth="3"
        />
      ))}
    </PatternSvg>
  );
}

/** Small dotted grid. */
export function PatternDots({ className, color }: PatternProps): JSX.Element {
  const dots: React.ReactNode[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 12; col++) {
      dots.push(
        <circle
          key={`${row}-${col}`}
          cx={12 + col * 16}
          cy={12 + row * 20}
          r="3"
          fill={color}
        />,
      );
    }
  }
  return (
    <PatternSvg className={className} color={color} viewBox="0 0 200 120">
      {dots}
    </PatternSvg>
  );
}

export const DECORATIVE_COLOR = BRAND_COLORS.navy;
