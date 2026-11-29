import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, SwitchField, TAU, formatSI, sig, trace } from "@/lab"

/** Both waves are 1 kHz, 1 V: one period is 1 ms, so the time shift is easy to read off. */
const PERIOD_MS = 1
const WINDOW_MS = 2
const N = 400

/** Two equal sine waves and the phase between them: shows phase as a shift in time, and what adding them gives. */
export function PhaseShiftLab() {
  const [phase, setPhase] = React.useState(90)
  const [showSum, setShowSum] = React.useState(false)

  const rad = (phase * Math.PI) / 180
  const { a, b, sum } = React.useMemo(() => {
    const a: [number, number][] = []
    const b: [number, number][] = []
    const sum: [number, number][] = []
    for (let k = 0; k <= N; k++) {
      const t = (WINDOW_MS * k) / N
      const va = Math.sin((TAU * t) / PERIOD_MS)
      const vb = Math.sin((TAU * t) / PERIOD_MS + rad)
      a.push([t, va])
      b.push([t, vb])
      sum.push([t, va + vb])
    }
    return { a, b, sum }
  }, [rad])

  const shift = (Math.abs(phase) / 360) * PERIOD_MS * 1e-3 // seconds
  // two equal sines add to one sine of amplitude 2·cos(φ/2); rounding hides the 1e-16 left over at 180°
  const sumAmp = Math.round(2 * Math.abs(Math.cos(rad / 2)) * 1e6) / 1e6
  // the crest of A in the second cycle, and the crest of B that belongs to it
  const crestA = 1.25 * PERIOD_MS
  const crestB = crestA - (phase / 360) * PERIOD_MS

  const relation = phase === 0 ? "同相" : Math.abs(phase) === 180 ? "逆相" : phase > 0 ? "B が進み" : "B が遅れ"
  let note: string
  if (phase === 0) note = "同相：2 つの波形が完全に重なり、同時にピークに達します。足し合わせると、振幅は 2 倍になります。"
  else if (Math.abs(phase) === 180) note = "逆相：A がピークのとき、B はちょうど谷にあります。足し合わせると、どこでも 0 になり、完全に打ち消し合います。"
  else
    note = `B は A より ${sig(Math.abs(phase))}° ${phase > 0 ? "進んでいます" : "遅れています"}。B のピークは A より ${formatSI(shift, "s")} ${phase > 0 ? "早く" : "遅れて"}来ます。これは ${sig(Math.abs(phase) / 360, 3)} 周期にあたります。2 つを足した振幅は ${formatSI(sumAmp, "V")} です。`

  return (
    <Lab
      title="位相差"
      hint="A と B はどちらも 1 kHz、振幅 1 V の正弦波です。位相を動かして、B のピーク（丸）が A に対して前へ動くか後ろへ動くかを見ます。"
      onReset={() => {
        setPhase(90)
        setShowSum(false)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: WINDOW_MS, label: "時間 (ms)" }}
          y={{ min: -2.2, max: 2.2, label: "電圧 (V)", ticks: [-2, -1, 0, 1, 2] }}
          series={[
            { points: a, label: "A（基準）", color: trace.voltage },
            { points: b, label: "B", color: trace.second },
            ...(showSum ? [{ points: sum, label: "A + B", color: trace.third, dashed: true }] : []),
          ]}
          markers={[
            { x: crestA, y: 1, color: trace.voltage },
            { x: crestB, y: 1, color: trace.second },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="A に対する B の位相" value={phase} onChange={setPhase} min={-180} max={180} step={5} unit="°" color={trace.second} />
        <SwitchField label="A + B を表示" hint="2 つの信号を足し合わせた波形" checked={showSum} onChange={setShowSum} />
      </LabControls>
      <LabReadouts>
        <Readout label="位相差" value={`${sig(Math.abs(phase))}°`} sub={relation} color={trace.second} />
        <Readout label="時間差" value={formatSI(shift, "s")} sub="位相差 ÷ 360° × 周期" />
        <Readout label="A + B の振幅" value={formatSI(sumAmp, "V")} sub="同相のとき 2 V、逆相のとき 0" color={trace.third} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
