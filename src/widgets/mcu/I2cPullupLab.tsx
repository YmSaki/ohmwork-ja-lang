import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, trace } from "@/lab"

const VDD = 3.3
/** The I²C spec measures rise time from 30 % to 70 % of VDD: t = RC · ln(0.7 / 0.3) ≈ 0.8473 · RC. */
const K_RISE = Math.log(0.7 / 0.3)
/** Low level the spec guarantees, and the current a standard / fast-mode device must be able to sink at it. */
const V_OL = 0.4
const I_SINK_MAX = 3e-3
/** Time window of the plot, ns. */
const T_MAX = 2000

const MODES = {
  std: { name: "スタンダードモード", rate: "100 kHz", limit: 1000 },
  fast: { name: "ファストモード", rate: "400 kHz", limit: 300 },
} as const

/**
 * The rising edge of an I²C line: the pull-up charges the bus capacitance, so
 * the edge is an RC curve. Rise time (30 % → 70 %) must stay under the limit
 * of the chosen speed; too small a resistor instead overloads the drivers.
 */
export function I2cPullupLab() {
  const [r, setR] = React.useState(4700)
  const [cPf, setCPf] = React.useState(100)
  const [mode, setMode] = React.useState<keyof typeof MODES>("std")

  const { name, limit } = MODES[mode]
  const tau = r * cPf * 1e-3 // ns: Ω × pF = 1e-12 s
  const t30 = -Math.log(0.7) * tau
  const t70 = -Math.log(0.3) * tau
  const rise = K_RISE * tau
  const sink = (VDD - V_OL) / r
  const slow = rise > limit
  const overload = sink > I_SINK_MAX

  let tone: "good" | "warn" | "bad" = "good"
  let note = `立ち上がり時間は ${formatSI(rise * 1e-9, "s")} で、${name}の ${limit} ns 以内です。Low に引くときの吸い込み電流 ${formatSI(sink, "A")} も 3 mA を超えていません。この組み合わせの値は使えます。`
  if (overload) {
    tone = "bad"
    note = `プルアップが小さすぎます。デバイスがバスを Low に引くとき ${formatSI(sink, "A")} を吸い込む必要があり、規格の 3 mA を超えるので、Low レベルを 0.4 V 以下に下げられないかもしれません。`
  } else if (slow) {
    tone = "warn"
    note = `立ち上がり時間 ${formatSI(rise * 1e-9, "s")} が${name}の上限 ${limit} ns を超えています。レベルが High のしきい値に届く前に、クロックが変わってしまいます。プルアップ抵抗を小さくするか、速度を下げてください。`
  }

  return (
    <Lab
      title="プルアップ抵抗と立ち上がりエッジ"
      hint="デバイスが手を離すと、プルアップ抵抗がバスの容量を充電します。抵抗と容量を調整して、立ち上がりがどれだけ遅くなるか見てください。"
      onReset={() => {
        setR(4700)
        setCPf(100)
        setMode("std")
      }}
    >
      <LabStage>
        <Plot
          height={220}
          x={{ min: 0, max: T_MAX, label: "時間 (ns)", format: (v) => String(Math.round(v)) }}
          y={{ min: 0, max: 4.2, label: "SCL 電圧 (V)", ticks: [0, 1, 2, 3, 4] }}
          series={[{ fn: (t) => VDD * (1 - Math.exp(-t / tau)), label: "手を離したあとの立ち上がりエッジ", color: trace.voltage }]}
          lines={[
            { y: 0.7 * VDD, label: "70%" },
            { y: 0.3 * VDD, label: "30%" },
            { x: t30 + limit, label: "遅くともここで 70% に到達", color: slow ? trace.power : trace.good },
          ]}
          markers={[
            { x: t30, y: 0.3 * VDD, color: trace.voltage },
            { x: t70, y: 0.7 * VDD, color: trace.voltage },
          ]}
        />
        <p className="mt-2 text-caption text-muted-foreground">2 つの丸は電圧が 30% と 70% に達した時刻で、その間隔が立ち上がり時間です。</p>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="プルアップ抵抗" value={r} onChange={setR} min={470} max={22000} log snap="E12" unit="Ω" />
        <SliderField label="バスの容量" value={cPf} onChange={setCPf} min={10} max={400} step={10} format={(v) => `${v} pF`} />
        <ControlField label="速度">
          <Segmented
            aria-label="速度"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "std", label: "100 kHz" },
              { value: "fast", label: "400 kHz" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>立ち上がり時間 <Tex>{String.raw`\approx 0.8473\,RC`}</Tex></>} value={formatSI(rise * 1e-9, "s")} color={trace.voltage} />
        <Readout label={`${name}の上限`} value={`${limit} ns`} color={slow ? trace.power : trace.good} sub={slow ? "超過" : "OK"} />
        <Readout label="Low に引くときの吸い込み電流" value={formatSI(sink, "A")} color={trace.current} sub={overload ? "3 mA 超過" : "上限 3 mA"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
