import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, formatSI, percent, sig, trace } from "@/lab"
import { V_CUTOFF, formatHours, openCircuitVoltage } from "./battery-model"

const STEPS = 400
const CAPACITY_MAX = 5000

interface Discharge {
  /** [discharged capacity in mAh, volts] */
  open: [number, number][]
  loaded: [number, number][]
  /** Capacity delivered before the terminal voltage reaches the cut-off, mAh. */
  delivered: number
  /** Energy delivered, Wh. */
  energy: number
}

/*
 * Terminal voltage = open-circuit voltage(state of charge) − I × r, followed
 * from full until it reaches the cut-off voltage. The area under the loaded
 * curve is the energy the load actually gets.
 */
function discharge(capacity: number, current: number, r: number): Discharge {
  const open: [number, number][] = []
  const loaded: [number, number][] = []
  let delivered = 0
  let energy = 0
  let done = false
  let prevV = 0
  let prevX = 0
  for (let k = 0; k <= STEPS; k++) {
    const soc = 1 - k / STEPS
    const ocv = openCircuitVoltage(soc)
    const v = ocv - current * r
    const x = (1 - soc) * capacity
    open.push([x, ocv])
    if (!done) {
      if (v <= V_CUTOFF) {
        if (k > 0) {
          // the exact point where the curve crosses the cut-off line
          const xCut = prevX + ((prevV - V_CUTOFF) / (prevV - v)) * (x - prevX)
          loaded.push([xCut, V_CUTOFF])
          energy += (((prevV + V_CUTOFF) / 2) * (xCut - prevX)) / 1000
          delivered = xCut
        }
        done = true
      } else {
        loaded.push([x, v])
        if (k > 0) energy += (((prevV + v) / 2) * (x - prevX)) / 1000
        delivered = x
      }
    }
    prevV = v
    prevX = x
  }
  return { open, loaded, delivered, energy }
}

/** A lithium-ion cell discharging into a constant-current load: terminal voltage against capacity drawn. */
export function BatteryLab() {
  const [current, setCurrent] = React.useState(1)
  const [capacity, setCapacity] = React.useState(2500)
  const [r, setR] = React.useState(0.08)

  const sim = React.useMemo(() => discharge(capacity, current, r), [capacity, current, r])
  const cRate = current / (capacity / 1000)
  const sag = current * r
  const heat = current * current * r
  const fraction = sim.delivered / capacity
  const hours = sim.delivered / 1000 / current
  const dead = sim.delivered <= 0
  const average = dead ? 0 : sim.energy / (sim.delivered / 1000)

  let tone: "neutral" | "warn" | "bad" = "neutral"
  let note: string
  if (dead) {
    tone = "bad"
    note = `${formatSI(current, "A")} が ${formatSI(r, "Ω")} の内部抵抗を流れると、${formatSI(sag, "V")} の電圧降下が生じます。負荷をつないだ瞬間に端子電圧が放電終止電圧 ${fixed(V_CUTOFF, 1)} V を下回り、保護回路がすぐに遮断するので、電気はまったく取り出せません。`
  } else if (fraction < 0.9) {
    tone = "warn"
    note = `内部抵抗の電圧降下 ${formatSI(sag, "V")} のせいで、端子電圧が早めに放電終止線に達し、公称容量の ${percent(fraction)} しか取り出せませんでした。残りの電気は電池の中にありますが、これだけ大きな電流では取り出せません。`
  } else if (cRate > 2) {
    tone = "warn"
    note = `${sig(cRate, 2)}C 放電は、容量型セルで一般的な 1C〜2C の上限を超えており、ハイレート対応のセルが必要です。内部抵抗の発熱は ${formatSI(heat, "W")} で、電池はかなり熱くなります。`
  } else {
    note = `負荷をつなぐと、端子電圧は全体として無負荷より ${formatSI(sag, "V")} 低くなります（内部抵抗の発熱は ${formatSI(heat, "W")}）。${fixed(V_CUTOFF, 1)} V の放電終止までに、公称容量の ${percent(fraction)} を取り出せました。`
  }

  return (
    <Lab
      title="リチウム電池の放電曲線"
      hint="負荷電流か内部抵抗を大きくして、端子電圧の曲線が全体にどう沈み、どこで早めに 3.0 V の放電終止線に達するか見ます。"
      onReset={() => {
        setCurrent(1)
        setCapacity(2500)
        setR(0.08)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: CAPACITY_MAX, label: "取り出した容量 (mAh)", ticks: [0, 1000, 2000, 3000, 4000, 5000], format: (v) => String(Math.round(v)) }}
          y={{ min: 2.8, max: 4.4, label: "電圧 (V)", format: (v) => fixed(v, 2) }}
          series={[
            { points: sim.open, label: "無負荷電圧（開放）", color: trace.ref, dashed: true, width: 1.5 },
            { points: sim.loaded, label: "負荷時の端子電圧", color: trace.voltage },
          ]}
          lines={[{ y: V_CUTOFF, label: `放電終止電圧 ${fixed(V_CUTOFF, 1)} V`, color: trace.power }]}
          markers={dead ? [] : [{ x: sim.delivered, y: V_CUTOFF, label: `${Math.round(sim.delivered)} mAh`, color: trace.voltage }]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField
          label="負荷電流"
          value={current}
          onChange={setCurrent}
          min={0.05}
          max={10}
          log
          color={trace.current}
          format={(v) => `${formatSI(v, "A")}（${sig(v / (capacity / 1000), 2)}C）`}
        />
        <SliderField label="電池容量" value={capacity} onChange={setCapacity} min={500} max={CAPACITY_MAX} step={100} format={(v) => `${Math.round(v)} mAh`} />
        <SliderField label="電池の内部抵抗" value={r} onChange={setR} min={0.02} max={0.5} log unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="駆動時間" value={formatHours(hours)} />
        <Readout label="取り出した容量" value={`${Math.round(sim.delivered)} mAh`} sub={`公称容量の ${percent(fraction)}`} />
        <Readout label="平均電圧" value={dead ? "—" : `${fixed(average, 2)} V`} color={trace.voltage} />
        <Readout label="取り出したエネルギー" value={formatSI(sim.energy, "Wh")} sub="平均電圧 × 容量" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
