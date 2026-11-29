import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, sig, tex, trace } from "@/lab"

/** Typical cells, same numbers as the table in the lesson. */
const PRESETS = [
  { value: "cr2032", label: "CR2032", cap: 220, volt: 3 },
  { value: "aa", label: "単3形", cap: 2500, volt: 1.5 },
  { value: "18650", label: "18650", cap: 3000, volt: 3.7 },
  { value: "bank", label: "モバイルバッテリー", cap: 10000, volt: 3.7 },
]

const HOURS_PER_YEAR = 8760

/** Hours as the unit a person would say, as [number, unit]: 分, 時間, 日 or 年. */
function durationParts(hours: number): [string, string] {
  if (hours < 1) return [sig(hours * 60, 3), "分"]
  if (hours < 48) return [sig(hours, 3), "時間"]
  if (hours < HOURS_PER_YEAR) return [sig(hours / 24, 3), "日"]
  return [sig(hours / HOURS_PER_YEAR, 3), "年"]
}
const duration = (hours: number) => durationParts(hours).join(" ")

/** The time axis is logarithmic; its ticks sit on durations people know by heart. */
const TIME_TICKS: [number, string][] = [
  [1 / 60, "1 分"],
  [1, "1 時間"],
  [24, "1 日"],
  [720, "30 日"],
  [8760, "1 年"],
  [87600, "10 年"],
  [876000, "100 年"],
]
const timeLabel = (hours: number) => TIME_TICKS.find(([t]) => Math.abs(hours / t - 1) < 1e-9)?.[1] ?? duration(hours)

/** Runtime = capacity ÷ load current, energy = capacity × voltage. The line on the log–log plot is the whole trade-off. */
export function BatteryLifeLab() {
  const [cap, setCap] = React.useState(3000) // mAh
  const [volt, setVolt] = React.useState(3.7) // V
  const [load, setLoad] = React.useState(0.1) // A

  const hours = cap / (load * 1000)
  const energy = (cap / 1000) * volt // Wh
  const power = volt * load // W
  const preset = PRESETS.find((b) => b.cap === cap && b.volt === volt)
  const [n, unit] = durationParts(hours)
  const sum = (
    <>
      <Tex>{`\\frac{${tex.num(sig(cap, 3))}\\,\\mathrm{mAh}}{${tex.si(load, "A")}} = ${tex.num(n)}`}</Tex> {unit}
    </>
  )

  let tone: "neutral" | "warn" = "neutral"
  let note: React.ReactNode
  if (preset?.value === "cr2032" && load > 0.003) {
    // the ideal formula is furthest from the truth here: a coin cell's internal resistance is far too high for this
    tone = "warn"
    note = (
      <>
        {sum}ですが、これは式どおりに計算しただけです。ボタン電池は内部抵抗が大きく、平均電流が小さい（数 mA 以内）負荷にしか向きません。これほど大きな電流では電圧が下がり、実際に取り出せる容量は公称値よりずっと少なくなります。
      </>
    )
  } else if (hours < 1) {
    tone = "warn"
    note = (
      <>
        {sum}。1 時間もたたずに放電しきります。これだけ急に放電すると、多くの電池は公称値より少ない容量しか取り出せず、発熱もはっきり目立ちます。
      </>
    )
  } else if (hours > 5 * HOURS_PER_YEAR) {
    tone = "warn"
    note = (
      <>
        {sum}。これは計算上の数字です。電池は使わなくても少しずつ減っていく（自己放電）ので、実際にはここまで持ちません。
      </>
    )
  } else {
    note = (
      <>
        {sum}。電池には合計 {formatSI(energy, "Wh")} のエネルギーがあり、負荷は 1 時間に {formatSI(power, "Wh")} 使います。
      </>
    )
  }

  return (
    <Lab
      title="電池の駆動時間の見積もり"
      hint="電池の種類を選び、負荷電流を動かします。電流が 1/10 になるごとに、駆動時間は 10 倍に延びます。"
      onReset={() => {
        setCap(3000)
        setVolt(3.7)
        setLoad(0.1)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0.01, max: 2000, log: true, label: "負荷電流 (mA)", format: (x) => sig(x, 3) }}
          y={{ min: 1 / 60, max: 3e6, log: true, label: "駆動時間", ticks: TIME_TICKS.map(([t]) => t), format: timeLabel }}
          series={[{ fn: (x) => cap / x, label: `${sig(cap, 3)} mAh 電池の駆動時間`, color: trace.second }]}
          markers={[{ x: load * 1000, y: hours, label: duration(hours), color: trace.second }]}
        />
      </LabStage>
      <LabControls columns={3}>
        {/* four options don't fit a half-width column on mid-size screens, so the presets get a row of their own */}
        <div className="col-span-full">
          <ControlField label="よく使う電池">
            <Segmented
              aria-label="よく使う電池"
              size="sm"
              value={preset?.value ?? ""}
              onValueChange={(id) => {
                const b = PRESETS.find((x) => x.value === id)
                if (!b) return
                setCap(b.cap)
                setVolt(b.volt)
              }}
              options={PRESETS.map((b) => ({ value: b.value, label: b.label }))}
            />
          </ControlField>
        </div>
        <SliderField label="負荷電流" value={load} onChange={setLoad} min={0.00001} max={2} log unit="A" color={trace.current} />
        <SliderField label="電池容量" value={cap} onChange={setCap} min={100} max={20000} log format={(c) => `${sig(c, 3)} mAh`} />
        <SliderField label="電池電圧" value={volt} onChange={setVolt} min={1.2} max={12} step={0.1} unit="V" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="駆動時間 = 容量 ÷ 電流" value={duration(hours)} sub={hours >= 48 ? `${sig(hours, 3)} 時間` : undefined} />
        <Readout label="電池のエネルギー = 容量 × 電圧" value={formatSI(energy, "Wh")} />
        <Readout label="負荷の電力 = 電圧 × 電流" value={formatSI(power, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
