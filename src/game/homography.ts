export type Pt2 = [number, number];

/**
 * Solves an 8x8 linear system using partial-pivot Gaussian elimination.
 * Returns null if the quad is degenerate (e.g. collapsed edge or extreme grazing angle).
 */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivot = r;
      }
    }
    if (maxAbs < 1e-8) return null;
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }

    const div = M[col][col];
    for (let c = col; c <= n; c++) {
      M[col][c] /= div;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes a CSS `matrix3d(...)` string mapping a `w x h` rectangle (origin 0,0)
 * onto an arbitrary projected quad `[tl, tr, br, bl]` in viewport CSS pixels.
 */
export function computeHomographyMatrix3d(
  w: number,
  h: number,
  tl: Pt2,
  tr: Pt2,
  br: Pt2,
  bl: Pt2
): string | null {
  const src: Pt2[] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const dst: Pt2[] = [tl, tr, br, bl];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i];
    const [dx, dy] = dst[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const sol = solve8x8(A, b);
  if (!sol) return null;
  const [a, bCoeff, c, d, e, f, g, hCoeff] = sol;

  for (const v of sol) {
    if (!Number.isFinite(v)) return null;
  }

  // Column-major 4x4 CSS matrix3d for transform-origin: 0 0
  return `matrix3d(${a.toFixed(6)},${d.toFixed(6)},0,${g.toFixed(8)},${bCoeff.toFixed(6)},${e.toFixed(6)},0,${hCoeff.toFixed(8)},0,0,1,0,${c.toFixed(3)},${f.toFixed(3)},0,1)`;
}
