import { useMemo } from 'react';
import { cn } from '@/lib/cn';

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic decorative QR-style matrix for tickets and receipts.
 * It looks like the printed QR in the design; it is not a real scannable code.
 */
export function QrPattern({ value, size = 132, className }: { value: string; size?: number; className?: string }) {
  const cells = useMemo(() => {
    const grid = 25;
    const matrix: boolean[][] = Array.from({ length: grid }, () => Array.from({ length: grid }, () => false));
    const inFinder = (r: number, c: number) =>
      (r < 8 && c < 8) || (r < 8 && c >= grid - 8) || (r >= grid - 8 && c < 8);
    const finderOn = (r: number, c: number) => {
      const local = (base: number, v: number) => v - base;
      let rr = r;
      let cc = c;
      if (r >= grid - 8) rr = r - (grid - 8);
      if (c >= grid - 8) cc = c - (grid - 8);
      const dr = Math.min(local(0, rr), 6 - local(0, rr));
      const dc = Math.min(local(0, cc), 6 - local(0, cc));
      const ring = Math.min(dr, dc);
      return ring === 0 || ring === 2 || (ring === 3 && dr >= 2 && dc >= 2 && dr <= 4 && dc <= 4) || ring === 1;
    };
    let state = hashString(value) || 1;
    const next = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967295;
    };
    for (let r = 0; r < grid; r += 1) {
      for (let c = 0; c < grid; c += 1) {
        if (inFinder(r, c)) {
          matrix[r][c] = finderOn(r, c);
        } else if (r === 6 || c === 6) {
          matrix[r][c] = false;
        } else {
          matrix[r][c] = next() > 0.52;
        }
      }
    }
    return matrix;
  }, [value]);

  const gridSize = cells.length;
  return (
    <svg
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      width={size}
      height={size}
      role="img"
      aria-label={`QR code for ${value}`}
      className={cn('rounded-[10px] bg-white', className)}
      shapeRendering="crispEdges"
    >
      <rect width={gridSize} height={gridSize} fill="#ffffff" />
      {cells.flatMap((row, r) =>
        row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width={1.02} height={1.02} fill="#131a15" /> : null)),
      )}
    </svg>
  );
}
