import QRCode from "qrcode";

/**
 * A real, scannable QR code drawn as square modules on a white tile with the standard quiet zone.
 * Built at render time on the server, so it ships as plain SVG with no client JS.
 * Always dark on white, in both themes, because that is what phone cameras read best.
 */
export function TableQr({ value, size = 96, label = "QR code for the demo table" }: { value: string; size?: number; label?: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const quiet = 2;
  const total = n + quiet * 2;
  let d = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules.get(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
  }
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="flex-none rounded-[6px]"
      role="img"
      aria-label={label}
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={d} fill="#141519" />
    </svg>
  );
}
