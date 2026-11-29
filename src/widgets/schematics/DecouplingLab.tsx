import * as React from "react"
import { Capacitor, Inductor, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Source, Tex, Wire, formatSI, percent, rk4, tex, trace } from "@/lab"

/*
 * Simplified model of a chip's supply pin.
 *
 *   regulator (ideal 3.3 V) ── R_S ── L (supply trace) ──┬── node v (the chip's VDD pin)
 *                                                        ├── C_DIE (the chip's own capacitance)
 *                                                        ├── ESR ── C (decoupling capacitor)
 *                                                        └── i_chip(t) (the chip, a current pulse)
 *
 *   L di/dt = V0 − R_S·i − v
 *   C_DIE dv/dt = i − i_chip − (v − vc) / ESR
 *   C dvc/dt = (v − vc) / ESR
 *
 * Integrated with RK4 at 0.02 ns (the ESR × C_DIE corner is 0.06 ns), sampled every 1 ns.
 * The capacitor's own inductance (ESL) and the trace between it and the pin are left out.
 */
const V0 = 3.3
const R_S = 0.3
const C_DIE = 2e-9
const ESR = 0.03
/** The pulse: starts at 20 ns, 2 ns edges, 40 ns flat top. */
const T0 = 20e-9
const TR = 2e-9
const TW = 40e-9
const T_END = 300e-9
const H = 0.02e-9
const PER_SAMPLE = 50
/** Slider floor that means "no capacitor fitted". */
const NONE = 1e-9

function pulse(t: number, amp: number) {
  if (t < T0) return 0
  if (t < T0 + TR) return (amp * (t - T0)) / TR
  if (t < T0 + TR + TW) return amp
  if (t < T0 + 2 * TR + TW) return amp * (1 - (t - T0 - TR - TW) / TR)
  return 0
}

/** Pin voltage over time, in [ns, V] pairs, plus its lowest and highest value. */
function simulate(c: number, l: number, amp: number) {
  const f = (t: number, [i, v, vc]: number[]) => {
    const ic = c > 0 ? (v - vc) / ESR : 0
    return [(V0 - R_S * i - v) / l, (i - pulse(t, amp) - ic) / C_DIE, c > 0 ? ic / c : 0]
  }
  let y = [0, V0, V0]
  let t = 0
  let min = V0
  let max = V0
  const points: [number, number][] = [[0, V0]]
  const steps = Math.round(T_END / H)
  for (let k = 1; k <= steps; k++) {
    y = rk4(f, t, y, H)
    t = k * H
    min = Math.min(min, y[1])
    max = Math.max(max, y[1])
    if (k % PER_SAMPLE === 0) points.push([t * 1e9, y[1]])
  }
  return { points, min, max }
}

/** A chip draws a sudden current pulse; the decoupling capacitor and the supply trace decide how far its pin voltage dips. */
export function DecouplingLab() {
  const [cap, setCap] = React.useState(100e-9)
  const [l, setL] = React.useState(10e-9)
  const [amp, setAmp] = React.useState(0.1)

  const none = cap < NONE * 1.1
  const c = none ? 0 : cap
  const { points, min, max } = React.useMemo(() => simulate(c, l, amp), [c, l, amp])
  const drop = V0 - min
  const over = max - V0
  const share = drop / V0
  const charge = amp * (TW + TR)
  const tone = share <= 0.05 ? "good" : share <= 0.1 ? "warn" : "bad"

  let note: string
  if (tone === "good") {
    note = none
      ? `バイパスコンデンサがありませんが、パルスは ${formatSI(amp, "A")} だけ、配線インダクタンスも ${formatSI(l, "H")} だけなので、電圧降下は ${formatSI(drop, "V")} で、まだ 5% 以内です。電流がもう少し増えると耐えられません。`
      : `${formatSI(c, "F")} のコンデンサがこの電流を補いました。電源ピンの電圧は ${formatSI(drop, "V")}（${percent(share, 1)}）しか下がらず、チップは気づきません。`
  } else if (tone === "warn") {
    note = `電源ピンの電圧が ${formatSI(drop, "V")} 下がり、3.3 V の 5% を超えました。${none ? "100 nF を 1 個付けてみましょう。" : "コンデンサをもう少し大きくするか、レギュレータをチップの近くに置いてください。"}`
  } else {
    note = `電源ピンの電圧が ${formatSI(Math.max(0, min), "V")} まで落ち、${percent(share)} 失われました。${none ? "電流を配線だけで送っているため、インダクタンスに阻まれています。" : "コンデンサが小さすぎて、これだけの電流を補えません。"}チップがリセットされたり、ADC の読み値が乱れたりするかもしれません。`
  }
  if (over > 0.05 * V0) note += ` 電流が止まった瞬間に、電圧は ${formatSI(max, "V")} まで跳ね上がります。これは配線インダクタンスとコンデンサが行き来して振動するためです。`

  return (
    <Lab
      title="バイパスコンデンサのシミュレーション"
      hint="チップが 20 ns で突然電流を引きます。バイパスコンデンサを「なし」にしてから、配線インダクタンスと電流を増やして、電源ピンの電圧を見ます。"
      onReset={() => {
        setCap(100e-9)
        setL(10e-9)
        setAmp(0.1)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Source (40, 95) rot 90: + at (40, 65), − at (40, 125); text right from x 62.
            Trace inductor (95, 40): (65…125); wires (40, 65)–(40, 40)–(65, 40) and (125, 40)–(250, 40)–(250, 65); junction (150, 40).
            Decoupling cap (150, 95): (150, 65…125), wire (150, 40)–(150, 65); text right from x 170.
            Chip as a current source (250, 95): (250, 65…125), arrow down; text right from x 272.
            Return wire (40, 125)–(40, 150)–(250, 150)–(250, 125), with (150, 125)–(150, 150) and a junction at (150, 150).
            "VDD" node name at (200, 32).
          */}
          <Schematic width={320} height={165} label="レギュレータが配線インダクタンスを介してチップに電力を供給し、チップの電源ピンの近くにバイパスコンデンサをグランドへつないだ回路">
            <Wire points={[[40, 65], [40, 40], [65, 40]]} />
            <Wire points={[[125, 40], [250, 40], [250, 65]]} />
            <Junction x={150} y={40} />
            <Wire points={[[150, 40], [150, 65]]} dashed={none} />
            <Wire points={[[40, 125], [40, 150], [250, 150], [250, 125]]} />
            <Wire points={[[150, 125], [150, 150]]} dashed={none} />
            <Junction x={150} y={150} />
            <Source x={40} y={95} rot={90} label="レギュレータ" value="3.3 V" />
            <Inductor x={95} y={40} label="配線インダクタンス" value={formatSI(l, "H")} />
            <Capacitor x={150} y={95} rot={90} label="バイパスコンデンサ" value={none ? "なし" : formatSI(c, "F")} dim={none} />
            <Source x={250} y={95} rot={90} kind="current" label="チップ" value={formatSI(amp, "A")} />
            <Label x={200} y={32} color={trace.voltage} weight={500}>
              VDD
            </Label>
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 300, label: "時間 (ns)" }}
            y={{ min: 2, max: 4.4, label: "チップの電源ピン電圧 (V)" }}
            series={[
              { points, label: "電源ピンの電圧", color: trace.voltage },
              // the ±5% band as series, not labelled reference lines: a label would sit on the trace near 3.3 V
              { fn: () => V0 * 0.95, label: "±5% の限界", color: trace.ref, dashed: true, width: 1.25 },
              { fn: () => V0 * 1.05, color: trace.ref, dashed: true, width: 1.25 },
            ]}
            lines={[{ x: T0 * 1e9, label: "電流を引き始める" }]}
            markers={[{ x: points.reduce((best, p) => (p[1] < best[1] ? p : best), points[0])[0], y: min, color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="バイパスコンデンサ" value={cap} onChange={setCap} min={NONE} max={10e-6} log format={(v) => (v < NONE * 1.1 ? "なし" : formatSI(v, "F"))} />
        <SliderField label="配線インダクタンス" value={l} onChange={setL} min={1e-9} max={30e-9} log unit="H" />
        <SliderField label="パルス電流" value={amp} onChange={setAmp} min={0.01} max={0.3} step={0.01} unit="A" color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="最低電圧" value={formatSI(min, "V")} color={trace.voltage} />
        <Readout label="最大の電圧降下" value={formatSI(drop, "V")} sub={`3.3 V の ${percent(share, 1)}`} />
        <Readout label="1 回に引き出される電荷 Q" value={formatSI(charge, "C")} sub={<Tex>{String.raw`${tex.si(amp, "A")} \times 42\,\mathrm{ns}`}</Tex>} />
        <Readout label={<>概算 <Tex>{"Q/C"}</Tex></>} value={none ? "コンデンサなし" : formatSI(charge / c, "V")} sub="コンデンサだけで給電したときの電圧降下" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
