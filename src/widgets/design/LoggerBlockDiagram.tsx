import { Label, Schematic, trace } from "@/lab"

/*
 * Block diagram of the lesson's running project (static figure).
 *
 *   boxes (x0..x1, y0..y1)            links (all horizontal, 40 long)
 *   電池     10..100,  20..64         電池 → マイコン    y = 42,  x 100..140   "3 V"
 *   センサ   10..100, 104..148        センサ ↔ マイコン  y = 126, x 100..140   "I²C"
 *   マイコン  140..200,  20..148        マイコン ↔ Flash   y = 42,  x 200..240   "SPI"
 *   Flash   240..330,  20..64         マイコン ↔ デバッグポート  y = 126, x 200..240   "SWD"
 *   デバッグポート  240..330, 104..148
 */
function Box({ x, y, w, h, title, sub }: { x: number; y: number; w: number; h: number; title: string; sub: string }) {
  const cx = x + w / 2
  const cy = y + h / 2
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={4} fill="var(--background)" />
      <Label x={cx} y={cy - 3} weight={500}>
        {title}
      </Label>
      <Label x={cx} y={cy + 13} size={12} muted>
        {sub}
      </Label>
    </g>
  )
}

/** A horizontal link with an arrowhead at the right end, and at the left end too when `both`. */
function Link({ x0, x1, y, label, both, color }: { x0: number; x1: number; y: number; label: string; both?: boolean; color?: string }) {
  const stroke = color ?? "var(--muted-foreground)"
  return (
    <g stroke={stroke} strokeWidth={1.4}>
      <path d={`M${x0} ${y}H${x1}M${x1 - 7} ${y - 3.5}L${x1} ${y}L${x1 - 7} ${y + 3.5}`} />
      {both && <path d={`M${x0 + 7} ${y - 3.5}L${x0} ${y}L${x0 + 7} ${y + 3.5}`} />}
      <Label x={(x0 + x1) / 2} y={y - 8} color={stroke}>
        {label}
      </Label>
    </g>
  )
}

/** System block diagram of the battery-powered temperature / humidity logger. */
export function LoggerBlockDiagram() {
  return (
    <Schematic width={340} height={168} minScale={0.8} label="温湿度ロガーのブロック図：電池がマイコンに給電し、マイコンが I²C でセンサを読み、SPI でフラッシュに書き込み、書き込み・デバッグ用ポートを引き出す">
      <Box x={10} y={20} w={90} h={44} title="電池" sub="CR2032" />
      <Box x={10} y={104} w={90} h={44} title="温湿度センサ" sub="SHT30" />
      <Box x={140} y={20} w={60} h={128} title="マイコン" sub="低消費電力" />
      <Box x={240} y={20} w={90} h={44} title="Flash メモリ" sub="W25Q16" />
      <Box x={240} y={104} w={90} h={44} title="デバッグ端子" sub="SWD、シリアル" />
      <Link x0={100} x1={140} y={42} label="3 V" color={trace.voltage} />
      <Link x0={100} x1={140} y={126} label="I²C" both />
      <Link x0={200} x1={240} y={42} label="SPI" both />
      <Link x0={200} x1={240} y={126} label="SWD" both />
    </Schematic>
  )
}
