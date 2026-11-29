import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, clamp, fixed, sig, tex, trace } from "@/lab"

type Kind = "voltage" | "power"

const R_MIN = 0.001
const R_MAX = 1000

/** "2 倍", "0.707 倍", "1/1000": small ratios read better as fractions. */
function times(x: number): string {
  return x >= 0.1 ? `${sig(x, 3)} 倍` : `1/${sig(1 / x, 3)}`
}

/** "+6.0 dB" / "−3.0 dB" / "0.0 dB". */
function signedDb(db: number): string {
  const v = Math.round(db * 10) / 10 || 0
  return `${v > 0 ? "+" : ""}${fixed(v, 1)} dB`
}

/** What a round dB value means, when the current value is close to one. */
const LANDMARKS: [number, string][] = [
  [0, "0 dB は 1 倍です。増幅も減衰もありません。"],
  [3, "+3 dB：電力は 2 倍、電圧は 1.41 倍です。"],
  [-3, "−3 dB：電力は半分、電圧は 0.707 倍です。RC フィルタのカットオフ周波数は、この点で定義されます。"],
  [6, "+6 dB：電圧は 2 倍、電力は 4 倍です。"],
  [-6, "−6 dB：電圧は半分、電力は 1/4 です。"],
  [10, "+10 dB：電力は 10 倍、電圧は約 3.16 倍です。"],
  [-10, "−10 dB：電力は 1/10、電圧は約 0.316 倍です。"],
  [20, "+20 dB：電圧は 10 倍、電力は 100 倍です。"],
  [-20, "−20 dB：電圧は 1/10、電力は 1/100 です。"],
  [40, "+40 dB：電圧は 100 倍、電力は 1 万倍です。"],
  [-40, "−40 dB：電圧は 1/100、電力は 1 万分の 1 です。"],
  [60, "+60 dB：電圧は 1000 倍、電力は 100 万倍です。"],
  [-60, "−60 dB：電圧は 1/1000、電力は 100 万分の 1 です。"],
]

/** Ratio ↔ decibels, for voltage ratios (20·log) and power ratios (10·log). The two sliders are the same position on two scales. */
export function DecibelLab() {
  const [kind, setKind] = React.useState<Kind>("voltage")
  const [ratio, setRatio] = React.useState(2)

  const k = kind === "voltage" ? 20 : 10
  const db = k * Math.log10(ratio)
  // the same dB figure, read as a voltage ratio and as a power ratio (power ∝ voltage²)
  const vRatio = kind === "voltage" ? ratio : Math.sqrt(ratio)
  const pRatio = kind === "voltage" ? ratio * ratio : ratio

  const landmark = LANDMARKS.find(([v]) => Math.abs(db - v) < 0.25)
  const note = landmark
    ? landmark[1]
    : `${signedDb(db)}：電圧は元の ${times(vRatio)}、電力は元の ${times(pRatio)} です。${db > 0 ? "正の dB は増幅を表します。" : "負の dB は減衰を表します。"}`

  return (
    <Lab
      title="倍率とデシベルの相互換算"
      hint="2 つのスライダーは同じ位置を 2 通りの目盛りで表しています。上は倍率（対数目盛り）、下は dB（等間隔の目盛り）です。さらに電圧比と電力比を切り替えて、同じ倍率が何 dB になるか見てください。"
      onReset={() => {
        setKind("voltage")
        setRatio(2)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: R_MIN, max: R_MAX, log: true, label: "倍率", ticks: [0.01, 1, 100], format: (v) => `×${sig(v, 3)}` }}
          y={{ min: -60, max: 60, label: "デシベル (dB)", ticks: [-60, -40, -20, 0, 20, 40, 60] }}
          series={[
            { fn: (x) => 20 * Math.log10(x), label: "電圧比：20·lg(倍率)", color: trace.voltage, dashed: kind !== "voltage", width: kind === "voltage" ? 2.5 : 1.5 },
            { fn: (x) => 10 * Math.log10(x), label: "電力比：10·lg(倍率)", color: trace.power, dashed: kind !== "power", width: kind === "power" ? 2.5 : 1.5 },
          ]}
          lines={[{ x: ratio }, { y: db }]}
          markers={[{ x: ratio, y: db, color: kind === "voltage" ? trace.voltage : trace.power }]}
        />
      </LabStage>
      <LabControls columns={1}>
        <ControlField label="この倍率が表すもの">
          <Segmented
            aria-label="この倍率が表すもの"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "voltage", label: "電圧比" },
              { value: "power", label: "電力比" },
            ]}
          />
        </ControlField>
        <SliderField label="倍率" value={ratio} onChange={setRatio} min={R_MIN} max={R_MAX} log format={(v) => `× ${sig(v, 3)}`} />
        <SliderField
          label="デシベル"
          value={db}
          onChange={(v) => setRatio(clamp(Number((10 ** (v / k)).toPrecision(4)), R_MIN, R_MAX))}
          min={-3 * k}
          max={3 * k}
          step={0.5}
          format={signedDb}
        />
      </LabControls>
      <LabReadouts>
        <Readout label="デシベル値" value={signedDb(db)} sub={<Tex>{String.raw`${k} \lg ${tex.num(sig(ratio, 3))}`}</Tex>} />
        <Readout label="電圧に換算すると" value={times(vRatio)} color={trace.voltage} />
        <Readout label="電力に換算すると" value={times(pRatio)} color={trace.power} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
