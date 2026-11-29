import * as React from "react"
import { Capacitor, Ground, Inductor, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Port, Readout, Resistor, Schematic, SliderField, TAU, Tex, Wire, formatSI, percent, sig, tex, trace } from "@/lab"

/** About 5 cm of wire, and a pin plus a scope probe at the far end. */
const L = 50e-9
const C = 20e-12
/** The logic swing, and what a 3.3 V pin usually tolerates (supply + 0.3 V). */
const VDD = 3.3
const V_LIMIT = 3.6

const W0 = 1 / Math.sqrt(L * C)
const Z0 = Math.sqrt(L / C)
const F0 = W0 / TAU
/** Time axis in ns; the edge leaves the driver at EDGE_NS. */
const WINDOW_NS = 60
const EDGE_NS = 5
const DT_NS = 0.05

/** Voltage across C, t seconds after a 0 → 1 step into the series R-L-C. Closed form for every damping ratio. */
function stepResponse(t: number, zeta: number): number {
  if (t <= 0) return 0
  const a = zeta * W0
  if (Math.abs(zeta - 1) < 1e-3) return 1 - Math.exp(-a * t) * (1 + a * t)
  if (zeta < 1) {
    const wd = W0 * Math.sqrt(1 - zeta * zeta)
    return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t))
  }
  const s = W0 * Math.sqrt(zeta * zeta - 1)
  const s1 = -a + s
  const s2 = -a - s
  return 1 - (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s2 - s1)
}

/** A fast logic edge into stray L and C: overshoot and ringing, and the series resistor that tames them. */
export function RingingLab() {
  const [r, setR] = React.useState(22)

  const zeta = r / (2 * Z0)
  const q = Z0 / r
  const { points, rise } = React.useMemo(() => {
    const points: [number, number][] = []
    let t10 = Number.NaN
    let t90 = Number.NaN
    let prev = 0
    for (let k = 0; k * DT_NS <= WINDOW_NS + 1e-9; k++) {
      const ns = k * DT_NS
      const y = stepResponse((ns - EDGE_NS) * 1e-9, zeta)
      // first crossings of 10% and 90%, interpolated between samples
      if (Number.isNaN(t10) && y >= 0.1) t10 = ns - (DT_NS * (y - 0.1)) / (y - prev || 1)
      if (Number.isNaN(t90) && y >= 0.9) t90 = ns - (DT_NS * (y - 0.9)) / (y - prev || 1)
      prev = y
      points.push([ns, VDD * y])
    }
    return { points, rise: (t90 - t10) * 1e-9 }
  }, [zeta])

  const overshoot = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : 0
  const peak = VDD * (1 + overshoot)
  const ringing = zeta < 1
  const riseText = Number.isFinite(rise) ? formatSI(rise, "s") : `${WINDOW_NS} ns 超`
  const rText = formatSI(r, "Ω")

  let tone: "good" | "warn" | "bad"
  let note: React.ReactNode
  if (overshoot > 0.3) {
    tone = "bad"
    note = `R = ${rText}、Q = ${sig(q, 2)}：電圧は ${formatSI(peak, "V")} まで一気に突き抜けてから戻り、そのあと何周期も行き来して振動します。3.3 V の IC のピンは通常 ${V_LIMIT} V までしか許容されず、超えた分はピンの保護ダイオードに流れ込みます。`
  } else if (peak > V_LIMIT) {
    tone = "warn"
    note = `R = ${rText}：まだ ${percent(overshoot, 1)} のオーバーシュートがあり、ピークは ${formatSI(peak, "V")} で、${V_LIMIT} V を上回っています。抵抗をもう少し大きくすれば抑えられます。`
  } else if (zeta <= 1.2) {
    tone = "good"
    note = (
      <>
        R = {rText}：{overshoot < 0.0005 ? "オーバーシュートなし" : `オーバーシュートは ${percent(overshoot, 1)} だけ`}で、エッジはきれいです。立ち上がり時間は {riseText}。抵抗を{" "}
        <Tex>{String.raw`2\sqrt{L/C} = ${tex.si(2 * Z0, "Ω")}`}</Tex> にすると、ちょうど振動しなくなります。
      </>
    )
  } else {
    tone = "warn"
    note = `R = ${rText}：リンギングはなくなりましたが、エッジは ${riseText} まで鈍りました。抵抗をさらに大きくすると、高速信号のレベルが確定する前に、次のビットが来てしまいます。`
  }

  /*
   * Schematic, 290 × 170. Signal path along y=60.
   *   driver port (30, 60), name above it
   *   R centre (90, 60) → terminals (60, 60) and (120, 60); labels above
   *   L centre (170, 60) → terminals (140, 60) and (200, 60); labels above
   *   node (230, 60); receiver port (260, 60), name above it
   *   C centre (230, 110) rot 90 → terminals (230, 80) and (230, 140); labels to its left (x ≤ 210), under the inductor
   *   ground hangs from (230, 140) down to y=158
   */
  return (
    <Lab title="エッジのリンギング" hint="ドライバ側が 0 → 3.3 V の理想的なステップを出力します。回路内の抵抗を動かして、受信側の波形が激しい振動から、きれいな波形、さらに鈍った波形へと変わる様子を見ます。" onReset={() => setR(22)}>
      <LabStage>
        <Schematic width={290} height={170} label="ドライバが直列抵抗と配線のインダクタンスを通して、グランドへの容量を持つ受信側につながる図">
          <Wire
            points={[
              [30, 60],
              [60, 60],
            ]}
          />
          <Wire
            points={[
              [120, 60],
              [140, 60],
            ]}
          />
          <Wire
            points={[
              [200, 60],
              [260, 60],
            ]}
          />
          <Wire
            points={[
              [230, 60],
              [230, 80],
            ]}
          />
          <Resistor x={90} y={60} label="ループ抵抗" value={rText} />
          <Inductor x={170} y={60} label="配線のインダクタンス" value={formatSI(L, "H")} />
          <Capacitor x={230} y={110} rot={90} label="負荷容量" value={formatSI(C, "F")} labelSide="left" />
          <Junction x={230} y={60} />
          <Ground x={230} y={140} />
          <Port x={30} y={60} label="ドライバ" side="top" />
          <Port x={260} y={60} label="受信側" side="top" color={trace.voltage} />
        </Schematic>
        <Plot
          className="mt-4"
          height={250}
          x={{ min: 0, max: WINDOW_NS, label: "時間 (ns)" }}
          y={{ min: -0.5, max: 7, label: "電圧 (V)", ticks: [0, 2, 4, 6] }}
          series={[
            {
              points: [
                [0, 0],
                [EDGE_NS, 0],
                [EDGE_NS, VDD],
                [WINDOW_NS, VDD],
              ],
              label: "ドライバ側（理想的なステップ）",
              color: trace.ref,
              dashed: true,
            },
            { points, label: "受信側に実際に見える波形", color: trace.voltage },
          ]}
          lines={[{ y: V_LIMIT, label: `ピンの上限 ${V_LIMIT} V`, color: trace.power }]}
        />
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="ループ抵抗 R（ドライバピンの内部抵抗 + 外付けの直列抵抗）" value={r} onChange={setR} min={4.7} max={330} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="ピーク電圧" value={formatSI(peak, "V")} sub={`オーバーシュート ${percent(overshoot, 1)}`} color={trace.voltage} />
        <Readout label="Q 値" value={sig(q, 2)} sub={<Tex>{String.raw`\sqrt{L/C}/R`}</Tex>} />
        <Readout label="リンギング周波数" value={ringing ? formatSI(F0 * Math.sqrt(1 - zeta * zeta), "Hz") : "振動しない"} sub={ringing ? `LC の共振周波数 ${formatSI(F0, "Hz")}` : "ダンピングが十分大きい"} />
        <Readout label="立ち上がり時間" value={riseText} sub="10% から 90% まで" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
