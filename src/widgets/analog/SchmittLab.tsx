import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, fixed, formatSI, trace } from "@/lab"

const VCC = 5
const MID = 2.5
const SWING = 2 // the clean signal is a sine between 0.5 V and 4.5 V
const WINDOW = 40 // ms: two periods
const PERIOD = 20
const SAMPLES = 480
const EXPECTED = 4 // a clean signal crosses the middle four times in two periods

/** One fixed stretch of white noise in −1…1 (same every render, so the picture holds still). */
const NOISE = (() => {
  let seed = 20251124
  return Array.from({ length: SAMPLES + 1 }, () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return (((x ^ (x >>> 14)) >>> 0) / 4294967296) * 2 - 1
  })
})()

/** A comparator with two thresholds: it flips high above the upper one and low below the lower one. */
export function SchmittLab() {
  const [hyst, setHyst] = React.useState(0)
  const [noise, setNoise] = React.useState(0.3)

  const upper = MID + hyst / 2
  const lower = MID - hyst / 2

  const { input, output, flips } = React.useMemo(() => {
    const input: [number, number][] = []
    const output: [number, number][] = []
    let high = false
    let flips = 0
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      // starts at the bottom of the sine, so the output starts low
      const v = MID - SWING * Math.cos((TAU * t) / PERIOD) + noise * NOISE[k]
      if (!high && v > upper) {
        high = true
        flips++
      } else if (high && v < lower) {
        high = false
        flips++
      }
      input.push([t, v])
      output.push([t, high ? VCC : 0])
    }
    return { input, output, flips }
  }, [noise, upper, lower])

  const extra = flips - EXPECTED
  let tone: "neutral" | "good" | "warn" | "bad"
  let note: string
  if (extra > 0) {
    tone = "bad"
    note = `入力がしきい値の近くでノイズに押されて行き来し、出力が余分に ${extra} 回反転しました。マイコンはこのグリッチを、何度ものボタン押下や多数のパルスと取り違えます。${hyst === 0 ? "ヒステリシスを加えてください。" : "ヒステリシスがまだ足りません。さらに広げてください。"}`
  } else if (hyst === 0) {
    tone = "neutral"
    note = "入力がきれいなので、しきい値 1 つでも反転は 4 回だけです。ノイズを戻して見てみましょう。"
  } else if (hyst < 2 * noise) {
    tone = "warn"
    note = `この区間では誤動作しませんでしたが、ヒステリシス（${formatSI(hyst, "V")}）がまだノイズのピーク間電圧（${formatSI(2 * noise, "V")}）より小さく、別のノイズなら誤って反転するかもしれません。`
  } else {
    tone = "good"
    note = `ヒステリシス ${formatSI(hyst, "V")} はノイズのピーク間電圧（${formatSI(2 * noise, "V")}）より広く、上側のしきい値を超えて反転したあとは、下側のしきい値まで下がらないと戻らないので、ノイズは届きません。代わりに、反転するタイミングが少し遅れます。`
  }

  return (
    <Lab
      title="シュミットトリガ：ヒステリシスつきのコンパレータ"
      hint="ヒステリシスが 0 なら普通のコンパレータです。ヒステリシスを広げて、出力のグリッチがいつ消えるか見てください。"
      onReset={() => {
        setHyst(0)
        setNoise(0.3)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW, label: "時間 (ms)" }}
          y={{ min: -0.5, max: 5.5, label: "電圧 (V)", ticks: [0, 1, 2, 3, 4, 5] }}
          series={[
            { points: input, label: "入力（ノイズつき）", color: trace.voltage, width: 1.5 },
            { points: output, label: "出力", color: trace.second, step: true },
            { fn: () => upper, label: hyst === 0 ? "しきい値" : "上側・下側のしきい値", color: trace.ref, dashed: true, width: 1.25 },
            { fn: () => lower, color: trace.ref, dashed: true, width: 1.25 },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="ヒステリシス幅（上下のしきい値の差）" value={hyst} onChange={setHyst} min={0} max={3} step={0.05} format={(v) => `${fixed(v, 2)} V`} />
        <SliderField label="ノイズ振幅（ピーク）" value={noise} onChange={setNoise} min={0} max={0.6} step={0.02} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="上側のしきい値" value={`${fixed(upper, 2)} V`} />
        <Readout label="下側のしきい値" value={`${fixed(lower, 2)} V`} />
        <Readout label="出力の反転回数" value={`${flips} 回`} color={trace.second} sub={`きれいな信号なら ${EXPECTED} 回`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
