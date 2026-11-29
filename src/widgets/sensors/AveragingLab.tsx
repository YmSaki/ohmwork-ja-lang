import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Tex, fixed, percent, trace } from "@/lab"
import { gaussianNoise, stdDev } from "./noise"

/** Samples drawn on screen. */
const SHOWN = 200
/** Longest averaging window (2^6). */
const MAX_N = 64
/** The true temperature jumps at this sample, to show what averaging costs. */
const STEP_AT = 70
const T_BEFORE = 25
const T_AFTER = 27

// One fixed noise record (standard deviation ≈ 1). The first MAX_N samples are
// history from before the plot starts, so every averaging window is full.
const NOISE = gaussianNoise(2024, 4096)
const NOISE_STD = stdDev(NOISE)

/** Standard deviation of the N-sample moving average of the record, measured for N = 1, 2, 4 … 64. */
const AVERAGED_STD = [0, 1, 2, 3, 4, 5, 6].map((k) => {
  const n = 2 ** k
  const out: number[] = []
  let sum = 0
  for (let i = 0; i < NOISE.length; i++) {
    sum += NOISE[i]
    if (i >= n) sum -= NOISE[i - n]
    if (i >= n - 1) out.push(sum / n)
  }
  return stdDev(out)
})

const truth = (i: number) => (i < STEP_AT ? T_BEFORE : T_AFTER)

/**
 * Noisy readings and their moving average: more samples per average means
 * less jitter (≈ 1/√N), and a slower answer when the real value changes.
 */
export function AveragingLab() {
  const [sigma, setSigma] = React.useState(0.4)
  const [k, setK] = React.useState(4)
  const n = 2 ** k

  const { rawPts, avgPts } = React.useMemo(() => {
    // reading number i (i may be negative: readings taken before the plot starts)
    const reading = (i: number) => truth(i) + sigma * NOISE[i + MAX_N]
    const rawPts: [number, number][] = []
    const avgPts: [number, number][] = []
    for (let i = 0; i < SHOWN; i++) {
      let sum = 0
      for (let j = i - n + 1; j <= i; j++) sum += reading(j)
      rawPts.push([i, reading(i)])
      avgPts.push([i, sum / n])
    }
    return { rawPts, avgPts }
  }, [sigma, n])

  const rawJitter = sigma * NOISE_STD
  const avgJitter = sigma * AVERAGED_STD[k]
  const ratio = AVERAGED_STD[k] / NOISE_STD
  const theory = 1 / Math.sqrt(n)

  const note =
    sigma === 0
      ? "ノイズを 0 にしました。このとき平均化には何の利点もなく、「反応が遅くなる」という代償だけが残ります。"
      : n === 1
        ? "平均化なし：読み値は毎回ノイズをそのまま含みますが、実際の温度が変わると、読み値はすぐに追従します。"
        : (
          <>
            {n} 回の平均で、ばらつきが元の {percent(ratio)} に抑えられました（理論値 <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>）。代償は反応が遅くなることです。{STEP_AT} 回目のサンプリングで温度が急に 2 °C 上がったとき、平均値が完全に追いつくまでにさらに {n} 回のサンプリングが必要です。
          </>
        )

  return (
    <Lab
      title="複数回のサンプリングで平均をとる"
      hint="細い線は毎回の生の読み値、太い線は直近 N 回の平均です。N を増やして、ばらつきが小さくなる様子と、温度の急変に追いつくまでの時間を見ます。"
      onReset={() => {
        setSigma(0.4)
        setK(4)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: 0, max: SHOWN, label: "サンプリング回数 (回)" }}
          y={{ min: 22, max: 30, label: "読み値 (°C)" }}
          series={[
            { points: rawPts, label: "生の読み値", color: trace.second, width: 1 },
            { points: avgPts, label: `直近 ${n} 回の平均`, color: trace.voltage, width: 2.5 },
            {
              points: [
                [0, T_BEFORE],
                [STEP_AT, T_AFTER],
                [SHOWN, T_AFTER],
              ],
              step: true,
              label: "実際の温度",
              color: trace.ref,
              dashed: true,
            },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="ノイズの大きさ（標準偏差）" value={sigma} onChange={setSigma} min={0} max={1} step={0.05} format={(v) => `${fixed(v, 2)} °C`} color={trace.second} />
        <SliderField label="平均回数 N" value={k} onChange={setK} min={0} max={6} step={1} format={(v) => `${2 ** v} 回`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="生の読み値のばらつき" value={`±${fixed(rawJitter, 2)} °C`} color={trace.second} />
        <Readout label="平均後のばらつき" value={`±${fixed(avgJitter, 2)} °C`} color={trace.voltage} />
        <Readout label="元の何倍まで下がったか" value={percent(ratio)} sub={
            <>
              理論値 <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>
            </>
          } />
        <Readout label="変化に追いつくまで" value={`${n} 回のサンプリング`} />
      </LabReadouts>
      <LabNote tone={n >= 32 && sigma > 0 ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
