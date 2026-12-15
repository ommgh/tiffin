/** A decorative QR-like grid (not scannable) for the table card vignette. */
export function FakeQr({ size = 120 }: { size?: number }) {
  const n = 21;
  const cell = size / n;
  const finder = (r: number, c: number) => {
    const inBox = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7;
    return inBox(0, 0) || inBox(0, n - 7) || inBox(n - 7, 0);
  };
  const rects: React.ReactNode[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (finder(r, c)) continue;
      const h = (Math.imul(r * 73 + c * 151 + 11, 2654435761) >>> 0) % 7;
      if (h < 3) rects.push(<rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} rx={cell * 0.2} />);
    }
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="fill-ink" aria-hidden>
      {rects}
      <Finder x={0} y={0} cell={cell} />
      <Finder x={n - 7} y={0} cell={cell} />
      <Finder x={0} y={n - 7} cell={cell} />
    </svg>
  );
}

function Finder({ x, y, cell }: { x: number; y: number; cell: number }) {
  return (
    <g transform={`translate(${x * cell} ${y * cell})`}>
      <rect width={cell * 7} height={cell * 7} rx={cell * 1.6} />
      <rect x={cell} y={cell} width={cell * 5} height={cell * 5} rx={cell * 1.1} fill="var(--surface)" />
      <rect x={cell * 2} y={cell * 2} width={cell * 3} height={cell * 3} rx={cell * 0.7} />
    </g>
  );
}
