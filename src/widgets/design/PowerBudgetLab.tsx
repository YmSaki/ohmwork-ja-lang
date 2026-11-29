import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Select, SliderField, SwitchField, formatSI, percent, sig, trace, useWidth } from "@/lab"

/*
 * Power budget of the lesson's running project, a battery-powered
 * temperature / humidity logger. Every load is either working or idle:
 *
 *   I_avg = Σ ( I_work · d + I_idle · (1 − d) ),   d = t_on / T
 *
 * Loads that follow the wake cycle use d = t_on / T; an always-on load
 * (a power LED, an MCU that never sleeps) uses d = 1.
 * Runtime = capacity / I_avg. The currents are typical orders of magnitude.
 */
const MCU_RUN = 5e-3
const MCU_SLEEP = 2e-6
const SENSOR_RUN = 1e-3
const SENSOR_IDLE = 0.2e-6
const OLED_RUN = 15e-3
const OLED_IDLE = 10e-6
const RADIO_RUN = 80e-3
const RADIO_IDLE = 5e-6
const LED_RUN = 2e-3

const BATTERIES = [
  // a coin cell's internal resistance (ten ohms and up) limits the pulse it can deliver
  { value: "cr2032", label: "CR2032 コイン電池（約 220 mAh）", name: "CR2032", mah: 220, pulse: 15e-3 },
  { value: "aa", label: "単3形乾電池 2 本（約 2500 mAh）", name: "単3形乾電池 2 本", mah: 2500, pulse: Infinity },
  { value: "18650", label: "18650 リチウムイオン電池（約 2600 mAh）", name: "18650", mah: 2600, pulse: Infinity },
]

interface Row {
  id: "mcu" | "sensor" | "oled" | "radio" | "led"
  name: string
  on: boolean
  /** Share of the average current spent working / idling, in amps. */
  work: number
  idle: number
  /** Current while working, for the peak. */
  peak: number
}

function duration(hours: number): string {
  if (hours < 1) return `${sig(hours * 60, 2)} 分`
  if (hours < 72) return `${sig(hours, 3)} 時間`
  const days = hours / 24
  if (days < 730) return `${sig(days, 3)} 日`
  return `${sig(days / 365, 3)} 年`
}

const fmtPeriod = (s: number) => (s < 60 ? `${sig(s, 3)} s` : s < 3600 ? `${sig(s / 60, 3)} 分` : `${sig(s / 3600, 3)} 時間`)

const ROW_H = 38

/** Horizontal bars: each load's share of the average current, split into working and idle parts. */
function ShareBars({ rows, total }: { rows: Row[]; total: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const w = Math.max(200, width)
  const top = rows.reduce((best, r) => (r.on && r.work + r.idle > best.work + best.idle ? r : best), rows[0])
  return (
    <div ref={ref} className="mx-auto w-full max-w-xl min-w-0">
      <svg width={w} height={rows.length * ROW_H} viewBox={`0 0 ${w} ${rows.length * ROW_H}`} role="img" aria-label="各モジュールが平均電流に占める割合" className="block max-w-full select-none">
        {rows.map((r, i) => {
          const y = i * ROW_H
          const sum = r.on ? r.work + r.idle : 0
          const workW = total > 0 ? (w * (r.on ? r.work : 0)) / total : 0
          const idleW = total > 0 ? (w * (r.on ? r.idle : 0)) / total : 0
          return (
            <g key={r.id} opacity={r.on ? 1 : 0.45}>
              <text x={0} y={y + 14} className="fill-foreground text-small">
                {r.name}
                {r.on && r.id === top.id ? " · 最大" : ""}
              </text>
              <text x={w} y={y + 14} textAnchor="end" className="tabular fill-muted-foreground text-caption">
                {r.on ? `${formatSI(sum, "A")} · ${percent(total > 0 ? sum / total : 0)}` : "未実装"}
              </text>
              <rect x={0} y={y + 21} width={w} height={9} rx={2} fill="var(--border)" />
              {workW > 0 && <rect x={0} y={y + 21} width={Math.max(1.5, workW)} height={9} rx={2} fill={trace.current} />}
              {idleW > 0 && <rect x={workW} y={y + 21} width={Math.max(1.5, Math.min(idleW, w - workW))} height={9} rx={2} fill={trace.current} opacity={0.4} />}
            </g>
          )
        })}
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-xs" style={{ background: trace.current }} />
          動作時に使う電流
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-xs opacity-40" style={{ background: trace.current }} />
          待機時に使う電流
        </span>
      </p>
    </div>
  )
}

/** Duty-cycled loads on a small battery: who eats the average current, and how long the cell lasts. */
export function PowerBudgetLab() {
  const [period, setPeriod] = React.useState(60)
  const [tOn, setTOn] = React.useState(0.2)
  const [battery, setBattery] = React.useState("cr2032")
  const [sleep, setSleep] = React.useState(true)
  const [sensor, setSensor] = React.useState(true)
  const [oled, setOled] = React.useState(false)
  const [radio, setRadio] = React.useState(false)
  const [led, setLed] = React.useState(false)

  const d = Math.min(1, tOn / period)
  const rows: Row[] = [
    { id: "mcu", name: "マイコン", on: true, work: sleep ? MCU_RUN * d : MCU_RUN, idle: sleep ? MCU_SLEEP * (1 - d) : 0, peak: MCU_RUN },
    { id: "sensor", name: "温湿度センサ", on: sensor, work: SENSOR_RUN * d, idle: SENSOR_IDLE * (1 - d), peak: SENSOR_RUN },
    { id: "oled", name: "OLED ディスプレイ", on: oled, work: OLED_RUN * d, idle: OLED_IDLE * (1 - d), peak: OLED_RUN },
    { id: "radio", name: "無線モジュール", on: radio, work: RADIO_RUN * d, idle: RADIO_IDLE * (1 - d), peak: RADIO_RUN },
    { id: "led", name: "電源インジケータ LED", on: led, work: LED_RUN, idle: 0, peak: LED_RUN },
  ]
  const active = rows.filter((r) => r.on)
  const avg = active.reduce((s, r) => s + r.work + r.idle, 0)
  const peak = active.reduce((s, r) => s + r.peak, 0)
  const idleShare = active.reduce((s, r) => s + r.idle, 0) / avg
  const cell = BATTERIES.find((b) => b.value === battery) ?? BATTERIES[0]
  const hours = cell.mah / (avg * 1000)
  const top = active.reduce((best, r) => (r.work + r.idle > best.work + best.idle ? r : best), active[0])
  const share = percent((top.work + top.idle) / avg)

  let tone: "neutral" | "good" | "warn" | "bad" = hours >= 365 * 24 ? "good" : "neutral"
  let note: string
  if (peak > cell.pulse) {
    tone = "bad"
    note = `起動時のピーク電流が ${formatSI(peak, "A")} あります。コイン電池の内部抵抗は十数 Ω 以上あり、出せるパルス電流は一般に十数 mA までです。それ以上流すと電圧が大きく落ち、マイコンがそのままリセットされます。電池を替えるか、大電流のモジュールを切ってください。`
  } else if (top.id === "mcu" && !sleep) {
    tone = "warn"
    note = `マイコンがずっと起きていて、それだけで 5 mA 必要になり、平均電流の ${share} を占めます。測定と測定の間にスリープさせるのが、電池駆動設計の第一歩です。`
  } else if (top.id === "led") {
    tone = "warn"
    note = `点きっぱなしのインジケータ LED は 2 mA 必要で、マイコンのスリープ電流の 1000 倍にあたり、平均電流の ${share} を占めます。電池駆動の基板では、インジケータは必要なときだけ一瞬光らせます。`
  } else if (top.id === "radio") {
    note = `無線モジュールは 1 回あたり ${formatSI(tOn, "s")} しか動作しませんが、平均電流の ${share} を占めています。何回分かのデータをためてまとめて送るか、1 回あたりの接続時間を短くすると、電池持ちがすぐ延びます。`
  } else if (top.id === "oled") {
    note = `ディスプレイは点灯中に 15 mA 必要で、平均電流の ${share} を占めます。ふだんは消しておき、ボタンが押されたときだけ数秒点灯させます。`
  } else if (idleShare > 0.5) {
    note = `いまは電力の大半を待機に使っています（${percent(idleShare)}）。起動間隔をさらに延ばしても、あまり節約できません。見るべきは各部品の待機電流と、レギュレータ自身の静止電流です。`
  } else {
    note = `最も電力を使うのは、${top.name}が起きている ${formatSI(tOn, "s")} の間で、平均電流の ${share} を占めます。起動間隔を延ばすか、1 回の動作をより早く終わらせると、電池持ちはさらに延びます。`
  }
  if (tone !== "bad" && hours > 5 * 365 * 24) note += " 計算上は 5 年を超えています。ここまで来ると、電池の自己放電と寿命がボトルネックになり、実際にはこれほど持ちません。"

  return (
    <Lab
      title="温湿度ロガーの消費電力の見積もり"
      hint="各モジュールをオン・オフし、起動間隔と 1 回の動作時間を調整して、平均電流と電池持ちがどう変わるか見ます。電流値は代表的なオーダーです。"
      onReset={() => {
        setPeriod(60)
        setTOn(0.2)
        setBattery("cr2032")
        setSleep(true)
        setSensor(true)
        setOled(false)
        setRadio(false)
        setLed(false)
      }}
    >
      <LabStage>
        <ShareBars rows={rows} total={avg} />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="何秒ごとに起動するか" value={period} onChange={setPeriod} min={1} max={3600} log format={fmtPeriod} />
        <SliderField label="1 回の起動で何秒動作するか" value={tOn} onChange={setTOn} min={0.01} max={5} log unit="s" />
        <ControlField label="電池">
          <Select aria-label="電池" className="w-full" value={battery} onValueChange={setBattery} options={BATTERIES.map((b) => ({ value: b.value, label: b.label }))} />
        </ControlField>
        <SwitchField label="マイコンを待機中はスリープさせる" hint="動作時 5 mA、スリープ時 2 μA" checked={sleep} onChange={setSleep} />
        <SwitchField label="温湿度センサ" hint="測定時 1 mA、待機時 0.2 μA" checked={sensor} onChange={setSensor} />
        <SwitchField label="OLED ディスプレイ（起動時に点灯）" hint="点灯時 15 mA、消灯時 10 μA" checked={oled} onChange={setOled} />
        <SwitchField label="無線モジュール（起動時に通信）" hint="送受信 80 mA、スリープ 5 μA（Wi-Fi のオーダー）" checked={radio} onChange={setRadio} />
        <SwitchField label="電源インジケータ LED（常時点灯）" hint="2 mA、ずっと点灯" checked={led} onChange={setLed} />
      </LabControls>
      <LabReadouts>
        <Readout label="起きている時間の割合" value={percent(d, d < 0.1 ? 2 : 0)} />
        <Readout label="平均電流" value={formatSI(avg, "A")} color={trace.current} />
        <Readout label="起動時のピーク電流" value={formatSI(peak, "A")} />
        <Readout label={`電池持ち（${cell.name}）`} value={duration(hours)} sub={`3 割の余裕を見ると：${duration(hours * 0.7)}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
